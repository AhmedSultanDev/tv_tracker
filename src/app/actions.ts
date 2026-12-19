"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { today } from "@/lib/dates";
import {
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
  const season = toId(seasonInput);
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
      OR: [
        { season: { lt: target.season } },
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
