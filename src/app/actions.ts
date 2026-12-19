"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { parseLocalDate, today } from "@/lib/dates";
import {
  EMOTIONS,
  MOVIE_STATUSES,
  SHOW_STATUSES,
  type MovieStatus,
  type ShowStatus,
} from "@/lib/statuses";
import { ensureMovie, ensureShow } from "@/lib/sync";
import { getCurrentUserId } from "@/lib/user";

// Server Functions are reachable by direct POST, so every input is checked
// here and every query is scoped to the current user.

function toId(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new Error("Invalid id");
  }
  return value;
}

function toStatus(value: unknown): ShowStatus {
  if (!SHOW_STATUSES.includes(value as ShowStatus)) {
    throw new Error("Invalid status");
  }
  return value as ShowStatus;
}

/** Add a show to the library, or change the status of one already in it. */
export async function setShowStatus(showIdInput: number, statusInput: string) {
  const showId = toId(showIdInput);
  const status = toStatus(statusInput);
  const userId = await getCurrentUserId();
  await ensureShow(showId);
  await db.userShow.upsert({
    where: { userId_showId: { userId, showId } },
    create: { userId, showId, status },
    update: { status },
  });
  refresh();
}

/** Remove a show from the library along with its watch history. */
export async function removeShow(showIdInput: number) {
  const showId = toId(showIdInput);
  const userId = await getCurrentUserId();
  await db.$transaction([
    db.watchedEpisode.deleteMany({ where: { userId, showId } }),
    db.userShow.deleteMany({ where: { userId, showId } }),
  ]);
  refresh();
}

/**
 * Watching an episode puts the show in the library, and moves a
 * "for later" or "stopped" show back to "watching".
 */
async function markWatching(userId: number, showId: number) {
  await db.userShow.upsert({
    where: { userId_showId: { userId, showId } },
    create: { userId, showId, status: "WATCHING" },
    update: { status: "WATCHING" },
  });
}

async function setWatched(
  userId: number,
  showId: number,
  episodeIds: number[],
  watched: boolean,
) {
  if (episodeIds.length === 0) return;
  if (!watched) {
    await db.watchedEpisode.deleteMany({
      where: { userId, episodeId: { in: episodeIds } },
    });
    return;
  }
  const already = await db.watchedEpisode.findMany({
    where: { userId, episodeId: { in: episodeIds } },
    select: { episodeId: true },
  });
  const have = new Set(already.map((a) => a.episodeId));
  const data = episodeIds
    .filter((id) => !have.has(id))
    .map((episodeId) => ({ userId, showId, episodeId }));
  if (data.length > 0) await db.watchedEpisode.createMany({ data });
  await markWatching(userId, showId);
}

export async function setEpisodeWatched(
  episodeIdInput: number,
  watched: boolean,
) {
  const episodeId = toId(episodeIdInput);
  const userId = await getCurrentUserId();
  const episode = await db.episode.findUnique({ where: { id: episodeId } });
  if (!episode) throw new Error("Episode not found");
  if (watched && !(episode.airDate && episode.airDate <= today())) {
    throw new Error("This episode has not aired yet");
  }
  await setWatched(userId, episode.showId, [episode.id], Boolean(watched));
  refresh();
}

/** Mark every aired episode of one season watched, or clear the season. */
export async function setSeasonWatched(
  showIdInput: number,
  seasonInput: number,
  watched: boolean,
) {
  const showId = toId(showIdInput);
  // Season 0 holds the specials.
  const season = seasonInput === 0 ? 0 : toId(seasonInput);
  const userId = await getCurrentUserId();
  const episodes = await db.episode.findMany({
    where: {
      showId,
      season,
      ...(watched ? { airDate: { lte: today() } } : {}),
    },
    select: { id: true },
  });
  await setWatched(
    userId,
    showId,
    episodes.map((e) => e.id),
    Boolean(watched),
  );
  refresh();
}

/** Mark the given episode and every aired episode before it as watched. */
export async function markWatchedUpTo(episodeIdInput: number) {
  const episodeId = toId(episodeIdInput);
  const userId = await getCurrentUserId();
  const target = await db.episode.findUnique({ where: { id: episodeId } });
  if (!target) throw new Error("Episode not found");
  const episodes = await db.episode.findMany({
    where: {
      showId: target.showId,
      airDate: { lte: today() },
      // Specials (season 0) come after every regular season in watch order.
      OR:
        target.season === 0
          ? [{ season: { gt: 0 } }, { season: 0, number: { lte: target.number } }]
          : [
              { season: { gt: 0, lt: target.season } },
              { season: target.season, number: { lte: target.number } },
            ],
    },
    select: { id: true },
  });
  await setWatched(
    userId,
    target.showId,
    episodes.map((e) => e.id),
    true,
  );
  refresh();
}

/**
 * Put a movie on the watchlist or mark it watched. Adds it to the library
 * if it is not there yet.
 */
export async function setMovieStatus(movieIdInput: number, statusInput: string) {
  const movieId = toId(movieIdInput);
  if (!MOVIE_STATUSES.includes(statusInput as MovieStatus)) {
    throw new Error("Invalid status");
  }
  const status = statusInput as MovieStatus;
  const userId = await getCurrentUserId();
  await ensureMovie(movieId);
  const watchedAt = status === "WATCHED" ? new Date() : null;
  await db.userMovie.upsert({
    where: { userId_movieId: { userId, movieId } },
    create: { userId, movieId, status, watchedAt },
    update: { status, watchedAt },
  });
  refresh();
}

/** Remove a movie from the library. */
export async function removeMovie(movieIdInput: number) {
  const movieId = toId(movieIdInput);
  const userId = await getCurrentUserId();
  await db.userMovie.deleteMany({ where: { userId, movieId } });
  refresh();
}

// ---------------------------------------------------------------------------
// Favourites and specials

/** Favouriting a show that is not in the library saves it for later. */
export async function setShowFavorite(showIdInput: number, favorite: boolean) {
  const showId = toId(showIdInput);
  const userId = await getCurrentUserId();
  await ensureShow(showId);
  await db.userShow.upsert({
    where: { userId_showId: { userId, showId } },
    create: { userId, showId, status: "FOR_LATER", favorite: Boolean(favorite) },
    update: { favorite: Boolean(favorite) },
  });
  refresh();
}

/** Favouriting a movie that is not in the library puts it on the watchlist. */
export async function setMovieFavorite(movieIdInput: number, favorite: boolean) {
  const movieId = toId(movieIdInput);
  const userId = await getCurrentUserId();
  await ensureMovie(movieId);
  await db.userMovie.upsert({
    where: { userId_movieId: { userId, movieId } },
    create: { userId, movieId, status: "WATCHLIST", favorite: Boolean(favorite) },
    update: { favorite: Boolean(favorite) },
  });
  refresh();
}

/** Count a show's specials (season 0) toward progress, or leave them out. */
export async function setIncludeSpecials(showIdInput: number, include: boolean) {
  const showId = toId(showIdInput);
  const userId = await getCurrentUserId();
  await db.userShow.updateMany({
    where: { userId, showId },
    data: { includeSpecials: Boolean(include) },
  });
  refresh();
}

// ---------------------------------------------------------------------------
// Ratings, reactions, watch dates and rewatches

type Reaction = {
  rating?: number | null;
  emotion?: string | null;
  favoriteCharacter?: string | null;
};

/** Validate a partial reaction. A key left out means "leave unchanged". */
function toReaction(input: unknown) {
  if (typeof input !== "object" || input === null) throw new Error("Invalid reaction");
  const raw = input as Reaction;
  const data: Reaction = {};
  if (raw.rating !== undefined) {
    if (
      raw.rating !== null &&
      !(Number.isInteger(raw.rating) && raw.rating >= 1 && raw.rating <= 5)
    ) {
      throw new Error("Invalid rating");
    }
    data.rating = raw.rating;
  }
  if (raw.emotion !== undefined) {
    if (raw.emotion !== null && !EMOTIONS.some((e) => e.id === raw.emotion)) {
      throw new Error("Invalid emotion");
    }
    data.emotion = raw.emotion;
  }
  if (raw.favoriteCharacter !== undefined) {
    if (
      raw.favoriteCharacter !== null &&
      (typeof raw.favoriteCharacter !== "string" ||
        raw.favoriteCharacter.length < 1 ||
        raw.favoriteCharacter.length > 120)
    ) {
      throw new Error("Invalid character");
    }
    data.favoriteCharacter = raw.favoriteCharacter;
  }
  return data;
}

/** A watch date typed by the user: a real day, not in the future. */
function toWatchDate(input: unknown): Date {
  if (typeof input !== "string") throw new Error("Invalid date");
  const date = parseLocalDate(input);
  if (!date || input > today()) throw new Error("Invalid date");
  return date;
}

function toCount(input: unknown): number {
  if (typeof input !== "number" || !Number.isInteger(input) || input < 1 || input > 999) {
    throw new Error("Invalid count");
  }
  return input;
}

/** Change the record of an episode the user has watched. */
async function updateWatched(
  episodeIdInput: number,
  data: { watchedAt?: Date; count?: number } & Reaction,
) {
  const episodeId = toId(episodeIdInput);
  const userId = await getCurrentUserId();
  const result = await db.watchedEpisode.updateMany({
    where: { userId, episodeId },
    data,
  });
  if (result.count === 0) throw new Error("Mark the episode watched first");
  refresh();
}

export async function setEpisodeReaction(episodeId: number, reaction: Reaction) {
  await updateWatched(episodeId, toReaction(reaction));
}

export async function setEpisodeWatchDate(episodeId: number, date: string) {
  await updateWatched(episodeId, { watchedAt: toWatchDate(date) });
}

export async function setEpisodeWatchCount(episodeId: number, count: number) {
  await updateWatched(episodeId, { count: toCount(count) });
}

/** Change the record of a movie the user has watched. */
async function updateWatchedMovie(
  movieIdInput: number,
  data: { watchedAt?: Date; watchCount?: number; rating?: number | null; emotion?: string | null },
) {
  const movieId = toId(movieIdInput);
  const userId = await getCurrentUserId();
  const result = await db.userMovie.updateMany({
    where: { userId, movieId, status: "WATCHED" },
    data,
  });
  if (result.count === 0) throw new Error("Mark the movie watched first");
  refresh();
}

export async function setMovieReaction(movieId: number, reaction: Reaction) {
  const { rating, emotion } = toReaction(reaction);
  await updateWatchedMovie(movieId, {
    ...(rating !== undefined ? { rating } : {}),
    ...(emotion !== undefined ? { emotion } : {}),
  });
}

export async function setMovieWatchDate(movieId: number, date: string) {
  await updateWatchedMovie(movieId, { watchedAt: toWatchDate(date) });
}

export async function setMovieWatchCount(movieId: number, count: number) {
  await updateWatchedMovie(movieId, { watchCount: toCount(count) });
}

// ---------------------------------------------------------------------------
// Custom lists

function toListName(input: unknown): string {
  const name = typeof input === "string" ? input.trim() : "";
  if (name.length < 1 || name.length > 60) {
    throw new Error("A list name needs 1 to 60 characters");
  }
  return name;
}

export async function createList(nameInput: string): Promise<number> {
  const name = toListName(nameInput);
  const userId = await getCurrentUserId();
  const list = await db.list.create({ data: { userId, name } });
  refresh();
  return list.id;
}

export async function renameList(listIdInput: number, nameInput: string) {
  const listId = toId(listIdInput);
  const name = toListName(nameInput);
  const userId = await getCurrentUserId();
  await db.list.updateMany({ where: { id: listId, userId }, data: { name } });
  refresh();
}

export async function deleteList(listIdInput: number) {
  const listId = toId(listIdInput);
  const userId = await getCurrentUserId();
  await db.list.deleteMany({ where: { id: listId, userId } });
  refresh();
}

/** Put a show or movie on a list, or take it off. */
export async function setListItem(
  listIdInput: number,
  kind: "show" | "movie",
  mediaIdInput: number,
  present: boolean,
) {
  const listId = toId(listIdInput);
  const mediaId = toId(mediaIdInput);
  if (kind !== "show" && kind !== "movie") throw new Error("Invalid kind");
  const userId = await getCurrentUserId();
  const list = await db.list.findFirst({ where: { id: listId, userId } });
  if (!list) throw new Error("List not found");

  const key = kind === "show" ? { showId: mediaId } : { movieId: mediaId };
  if (!present) {
    await db.listItem.deleteMany({ where: { listId, ...key } });
  } else {
    if (kind === "show") await ensureShow(mediaId);
    else await ensureMovie(mediaId);
    const existing = await db.listItem.findFirst({ where: { listId, ...key } });
    if (!existing) await db.listItem.create({ data: { listId, ...key } });
  }
  refresh();
}

// ---------------------------------------------------------------------------
// Settings and alerts

export async function setRegion(regionInput: string) {
  if (typeof regionInput !== "string" || !/^[A-Z]{2}$/.test(regionInput)) {
    throw new Error("Invalid region");
  }
  const userId = await getCurrentUserId();
  await db.user.update({ where: { id: userId }, data: { region: regionInput } });
  refresh();
}

/** Clear the alerts: only things airing after today will show from now on. */
export async function markAlertsSeen() {
  const userId = await getCurrentUserId();
  await db.user.update({
    where: { id: userId },
    data: { alertsSeenAt: new Date() },
  });
  refresh();
}
