import { db } from "@/lib/db";
import { fetchMovie, fetchShowWithEpisodes } from "@/lib/tmdb";

const HOUR = 60 * 60 * 1000;
const inFlight = new Map<number, Promise<void>>();
const moviesInFlight = new Map<number, Promise<void>>();

/** Shows still airing change often; finished ones rarely do. */
function maxAge(tmdbStatus: string) {
  return tmdbStatus === "Ended" || tmdbStatus === "Canceled"
    ? 7 * 24 * HOUR
    : 12 * HOUR;
}

/** Copy a show and its episodes from TMDB into the local database. */
async function syncShow(showId: number) {
  const { details, episodes } = await fetchShowWithEpisodes(showId);

  const showData = {
    name: details.name,
    overview: details.overview ?? "",
    posterPath: details.poster_path,
    backdropPath: details.backdrop_path,
    firstAirDate: details.first_air_date || null,
    tmdbStatus: details.status ?? "",
    genres: JSON.stringify(details.genres.map((g) => g.name)),
    originCountry: JSON.stringify(details.origin_country ?? []),
    networks: JSON.stringify(details.networks.map((n) => n.name)),
    voteAverage: details.vote_average ?? 0,
    voteCount: details.vote_count ?? 0,
    syncedAt: new Date(),
  };
  const fallbackRuntime = details.episode_run_time?.[0] ?? null;

  await db.$transaction(
    async (tx) => {
      await tx.show.upsert({
        where: { id: showId },
        create: { id: showId, ...showData },
        update: showData,
      });

      const existing = await tx.episode.findMany({ where: { showId } });
      const bySlot = new Map(existing.map((e) => [`${e.season}:${e.number}`, e]));
      const seen = new Set<string>();
      const toCreate = [];

      for (const ep of episodes) {
        const slot = `${ep.season_number}:${ep.episode_number}`;
        if (seen.has(slot)) continue;
        seen.add(slot);
        const data = {
          tmdbId: ep.id,
          name: ep.name ?? "",
          overview: ep.overview ?? "",
          airDate: ep.air_date || null,
          runtime: ep.runtime ?? fallbackRuntime,
          stillPath: ep.still_path,
        };
        const current = bySlot.get(slot);
        if (!current) {
          toCreate.push({
            showId,
            season: ep.season_number,
            number: ep.episode_number,
            ...data,
          });
        } else if (
          current.tmdbId !== data.tmdbId ||
          current.name !== data.name ||
          current.overview !== data.overview ||
          current.airDate !== data.airDate ||
          current.runtime !== data.runtime ||
          current.stillPath !== data.stillPath
        ) {
          await tx.episode.update({ where: { id: current.id }, data });
        }
      }

      if (toCreate.length > 0) await tx.episode.createMany({ data: toCreate });

      // Drop episodes TMDB no longer lists, but never ones the user has watched.
      const gone = existing
        .filter((e) => !seen.has(`${e.season}:${e.number}`))
        .map((e) => e.id);
      if (gone.length > 0) {
        await tx.episode.deleteMany({
          where: { id: { in: gone }, watched: { none: {} } },
        });
      }
    },
    { timeout: 60_000 },
  );
}

/**
 * Make sure a show exists locally and is reasonably fresh.
 * If a refresh fails but we already have a copy, the stale copy is kept.
 */
export async function ensureShow(showId: number): Promise<void> {
  const current = await db.show.findUnique({
    where: { id: showId },
    select: { syncedAt: true, tmdbStatus: true },
  });
  if (
    current &&
    Date.now() - current.syncedAt.getTime() < maxAge(current.tmdbStatus)
  ) {
    return;
  }

  let job = inFlight.get(showId);
  if (!job) {
    job = syncShow(showId).finally(() => inFlight.delete(showId));
    inFlight.set(showId, job);
  }
  try {
    await job;
  } catch (error) {
    if (!current) throw error;
    console.error(`Refresh of show ${showId} failed; using stored copy.`, error);
  }
}

/** Refresh every stale show in a user's library, a few at a time. */
export async function refreshLibrary(userId: number) {
  const rows = await db.userShow.findMany({
    where: { userId, status: "WATCHING" },
    select: { showId: true },
  });
  const ids = rows.map((r) => r.showId);
  for (let i = 0; i < ids.length; i += 5) {
    await Promise.all(ids.slice(i, i + 5).map((id) => ensureShow(id)));
  }
}

async function syncMovie(movieId: number) {
  const details = await fetchMovie(movieId);
  const data = {
    title: details.title,
    overview: details.overview ?? "",
    posterPath: details.poster_path,
    backdropPath: details.backdrop_path,
    releaseDate: details.release_date || null,
    runtime: details.runtime || null,
    tmdbStatus: details.status ?? "",
    genres: JSON.stringify(details.genres.map((g) => g.name)),
    originCountry: JSON.stringify(details.origin_country ?? []),
    voteAverage: details.vote_average ?? 0,
    voteCount: details.vote_count ?? 0,
    syncedAt: new Date(),
  };
  await db.movie.upsert({
    where: { id: movieId },
    create: { id: movieId, ...data },
    update: data,
  });
}

/**
 * Make sure a movie exists locally and is reasonably fresh. Released movies
 * rarely change; upcoming ones get their date and runtime filled in over time.
 */
export async function ensureMovie(movieId: number): Promise<void> {
  const current = await db.movie.findUnique({
    where: { id: movieId },
    select: { syncedAt: true, tmdbStatus: true },
  });
  const maxAgeMs = current?.tmdbStatus === "Released" ? 7 * 24 * HOUR : 24 * HOUR;
  if (current && Date.now() - current.syncedAt.getTime() < maxAgeMs) return;

  let job = moviesInFlight.get(movieId);
  if (!job) {
    job = syncMovie(movieId).finally(() => moviesInFlight.delete(movieId));
    moviesInFlight.set(movieId, job);
  }
  try {
    await job;
  } catch (error) {
    if (!current) throw error;
    console.error(`Refresh of movie ${movieId} failed; using stored copy.`, error);
  }
}
