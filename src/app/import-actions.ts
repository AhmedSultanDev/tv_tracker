"use server";

import { refresh } from "next/cache";
import type {
  ImportList,
  ImportMovie,
  ImportResult,
  ImportShow,
} from "@/lib/backup";
import { db } from "@/lib/db";
import { EMOTIONS, MOVIE_STATUSES, SHOW_STATUSES } from "@/lib/statuses";
import { ensureMovie, ensureShow } from "@/lib/sync";
import {
  findMovieByImdbId,
  findMovieByName,
  findShowByName,
  findShowByTvdbId,
  TmdbError,
} from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

// Import files come from outside the app, so nothing in a payload is trusted:
// every field is checked or dropped before it reaches the database.

const isId = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;

function toDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || value.length > 40) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) return undefined;
  return date.getFullYear() >= 1950 ? date : undefined;
}

const toRating = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
const toEmotion = (v: unknown) =>
  EMOTIONS.some((e) => e.id === v) ? (v as string) : null;
const toCount = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 999 ? v : 1;
const toName = (v: unknown) =>
  typeof v === "string" ? v.trim().slice(0, 200) : "";

/**
 * Other catalogues can split a show into seasons differently from TMDB
 * (common for anime: 17 seasons there, 2 here). Season and episode numbers
 * then point at the wrong episodes, but the running order still lines up.
 *
 * This decides which to trust. Only the part of the show the user has
 * watched matters, so seasons after their last watched one are ignored
 * (they are often just announced, with different counts on each side).
 * Numbers win unless a fifth of that part does not line up: small
 * differences, like a double-length finale counted once or twice, or a
 * mini-episode filed under a season, are better left to the numbers.
 */
function shouldMatchByOrder(
  layout: unknown,
  ourSeasonSizes: number[],
  watched: { s: number; e: number; abs?: number }[],
  hasSlot: (season: number, number: number) => boolean,
): boolean {
  if (!Array.isArray(layout) || layout.length === 0 || layout.length > 500) return false;
  if (!layout.every((n) => Number.isInteger(n) && n >= 0)) return false;
  const theirs = layout as number[];
  const regular = watched.filter((ep) => ep.s > 0);
  if (regular.length === 0 || !regular.every((ep) => Number.isInteger(ep.abs))) return false;

  // Index of the season holding the last watched episode, and how many
  // episodes the source has up to the end of it.
  const furthest = Math.max(...regular.map((ep) => ep.abs as number));
  let last = 0;
  let total = theirs[0];
  while (total < furthest && last < theirs.length - 1) total += theirs[++last];

  // Two independent signs of a different split: watched episodes whose
  // number does not exist here, and earlier seasons of a different length.
  const unplaced = regular.filter((ep) => !hasSlot(ep.s, ep.e)).length;
  let sizeGap = 0;
  for (let i = 0; i < last; i++) {
    sizeGap += Math.abs(theirs[i] - (ourSeasonSizes[i] ?? 0));
  }
  return unplaced > regular.length * 0.2 || sizeGap > total * 0.2;
}

/** Import one show: find it on TMDB, add it, and mark its episodes watched. */
export async function importShow(input: ImportShow): Promise<ImportResult> {
  const title = toName(input?.name) || "Unnamed show";
  try {
    const userId = await getCurrentUserId();

    let showId: number | null = isId(input.tmdbId) ? input.tmdbId : null;
    if (!showId && isId(input.tvdbId)) showId = await findShowByTvdbId(input.tvdbId);
    let guessedFrom: string | undefined;
    if (!showId && toName(input.name)) {
      showId = await findShowByName(toName(input.name));
      if (showId) guessedFrom = toName(input.name);
    }
    if (!showId) return { ok: false, title, reason: "No matching show found" };

    await ensureShow(showId);
    const show = await db.show.findUniqueOrThrow({
      where: { id: showId },
      select: { name: true },
    });

    const episodes = Array.isArray(input.episodes) ? input.episodes.slice(0, 20_000) : [];
    const wantsSpecials = episodes.some((e) => e?.s === 0);
    const status = SHOW_STATUSES.find((s) => s === input.status);
    const favorite = input.favorite === true;
    const includeSpecials = input.includeSpecials === true || wantsSpecials;
    await db.userShow.upsert({
      where: { userId_showId: { userId, showId } },
      create: {
        userId,
        showId,
        status: status ?? "WATCHING",
        favorite,
        includeSpecials,
        addedAt: toDate(input.addedAt) ?? new Date(),
      },
      // An existing entry keeps its status unless the file states one.
      update: {
        ...(status ? { status } : {}),
        ...(favorite ? { favorite } : {}),
        ...(includeSpecials ? { includeSpecials } : {}),
      },
    });

    const [stored, already] = await Promise.all([
      db.episode.findMany({
        where: { showId },
        select: { id: true, season: true, number: true },
      }),
      db.watchedEpisode.findMany({
        where: { userId, showId },
        select: { episodeId: true },
      }),
    ]);
    const bySlot = new Map(stored.map((e) => [`${e.season}:${e.number}`, e.id]));
    const regular = stored
      .filter((e) => e.season > 0)
      .sort((a, b) => a.season - b.season || a.number - b.number);
    const seasonSizes = new Map<number, number>();
    for (const e of regular) seasonSizes.set(e.season, (seasonSizes.get(e.season) ?? 0) + 1);
    const byOrder = shouldMatchByOrder(
      input.layout,
      [...seasonSizes.values()],
      episodes.filter((ep) => Number.isInteger(ep?.s) && Number.isInteger(ep?.e)),
      (season, number) => bySlot.has(`${season}:${number}`),
    );
    const have = new Set(already.map((a) => a.episodeId));

    let missing = 0;
    let skipped = 0;
    const rows = [];
    for (const ep of episodes) {
      if (!Number.isInteger(ep?.s) || !Number.isInteger(ep?.e)) continue;
      const episodeId =
        byOrder && ep.s > 0
          ? Number.isInteger(ep.abs)
            ? regular[(ep.abs as number) - 1]?.id
            : undefined
          : bySlot.get(`${ep.s}:${ep.e}`);
      if (!episodeId) {
        missing++;
        continue;
      }
      if (have.has(episodeId)) {
        skipped++;
        continue;
      }
      have.add(episodeId);
      rows.push({
        userId,
        showId,
        episodeId,
        watchedAt: toDate(ep.at) ?? new Date(),
        count: toCount(ep.count),
        rating: toRating(ep.rating),
        emotion: toEmotion(ep.emotion),
        favoriteCharacter: toName(ep.character).slice(0, 120) || null,
      });
    }
    if (rows.length > 0) await db.watchedEpisode.createMany({ data: rows });

    refresh();
    return {
      ok: true,
      title: show.name,
      added: rows.length,
      already: skipped,
      missing,
      guessedFrom,
      ...(byOrder ? { byOrder } : {}),
    };
  } catch (error) {
    console.error(`Import of show "${title}" failed.`, error);
    const reason =
      error instanceof TmdbError && error.status === 404
        ? "No matching show found"
        : "Something went wrong while importing it";
    return { ok: false, title, reason };
  }
}

/** Import one movie: find it on TMDB and add it with its status. */
export async function importMovie(input: ImportMovie): Promise<ImportResult> {
  const title = toName(input?.name) || "Unnamed movie";
  try {
    const userId = await getCurrentUserId();

    let movieId: number | null = isId(input.tmdbId) ? input.tmdbId : null;
    let guessedFrom: string | undefined;
    if (!movieId && typeof input.imdbId === "string" && /^tt\d{5,10}$/.test(input.imdbId)) {
      movieId = await findMovieByImdbId(input.imdbId);
    }
    if (!movieId && toName(input.name)) {
      const year =
        typeof input.year === "number" && input.year > 1870 && input.year < 2200
          ? input.year
          : undefined;
      const found =
        (await findMovieByName(toName(input.name), year)) ??
        (year ? await findMovieByName(toName(input.name)) : null);
      movieId = found?.id ?? null;
      if (movieId) guessedFrom = toName(input.name);
    }
    if (!movieId) return { ok: false, title, reason: "No matching movie found" };

    await ensureMovie(movieId);
    const movie = await db.movie.findUniqueOrThrow({
      where: { id: movieId },
      select: { title: true },
    });

    const status = MOVIE_STATUSES.find((s) => s === input.status) ?? "WATCHED";
    const existing = await db.userMovie.findUnique({
      where: { userId_movieId: { userId, movieId } },
    });
    // Never downgrade a movie already marked watched to the watchlist.
    if (existing && (existing.status === "WATCHED" || status === "WATCHLIST")) {
      if (input.favorite === true && !existing.favorite) {
        await db.userMovie.update({
          where: { userId_movieId: { userId, movieId } },
          data: { favorite: true },
        });
      }
      return { ok: true, title: movie.title, added: 0, already: 1, missing: 0, guessedFrom };
    }

    const data = {
      status,
      favorite: input.favorite === true,
      watchedAt: status === "WATCHED" ? (toDate(input.at) ?? new Date()) : null,
      watchCount: toCount(input.count),
      rating: status === "WATCHED" ? toRating(input.rating) : null,
      emotion: status === "WATCHED" ? toEmotion(input.emotion) : null,
    };
    await db.userMovie.upsert({
      where: { userId_movieId: { userId, movieId } },
      create: {
        userId,
        movieId,
        addedAt: toDate(input.addedAt) ?? new Date(),
        ...data,
      },
      update: data,
    });

    refresh();
    return { ok: true, title: movie.title, added: 1, already: 0, missing: 0, guessedFrom };
  } catch (error) {
    console.error(`Import of movie "${title}" failed.`, error);
    const reason =
      error instanceof TmdbError && error.status === 404
        ? "No matching movie found"
        : "Something went wrong while importing it";
    return { ok: false, title, reason };
  }
}

/** Restore one custom list from a backup, merging into a list of the same name. */
export async function importList(input: ImportList): Promise<ImportResult> {
  const title = toName(input?.name).slice(0, 60) || "Unnamed list";
  try {
    const userId = await getCurrentUserId();
    const list =
      (await db.list.findFirst({ where: { userId, name: title } })) ??
      (await db.list.create({ data: { userId, name: title } }));

    let added = 0;
    let already = 0;
    let missing = 0;
    const items = Array.isArray(input.items) ? input.items.slice(0, 2000) : [];
    for (const item of items) {
      if (!isId(item?.tmdbId) || (item.type !== "show" && item.type !== "movie")) {
        continue;
      }
      const key =
        item.type === "show" ? { showId: item.tmdbId } : { movieId: item.tmdbId };
      try {
        if (item.type === "show") await ensureShow(item.tmdbId);
        else await ensureMovie(item.tmdbId);
      } catch {
        missing++;
        continue;
      }
      const existing = await db.listItem.findFirst({ where: { listId: list.id, ...key } });
      if (existing) already++;
      else {
        await db.listItem.create({ data: { listId: list.id, ...key } });
        added++;
      }
    }
    refresh();
    return { ok: true, title, added, already, missing };
  } catch (error) {
    console.error(`Import of list "${title}" failed.`, error);
    return { ok: false, title, reason: "Something went wrong while importing it" };
  }
}
