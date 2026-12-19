import { db } from "@/lib/db";
import { hasAired, today } from "@/lib/dates";
import type { ShowStatus } from "@/lib/statuses";

export type EpisodeRef = {
  id: number;
  season: number;
  number: number;
  name: string;
  airDate: string | null;
};

export type LibraryShow = {
  showId: number;
  name: string;
  posterPath: string | null;
  status: ShowStatus;
  ended: boolean;
  /** Episodes that have aired. */
  aired: number;
  /** Aired episodes the user has watched. */
  watched: number;
  /** Next aired episode the user has not watched. */
  next: EpisodeRef | null;
  /** Next episode with a future air date. */
  upcoming: EpisodeRef | null;
  lastWatchedAt: Date | null;
  addedAt: Date;
};

function isEnded(tmdbStatus: string) {
  return tmdbStatus === "Ended" || tmdbStatus === "Canceled";
}

/** Every show in the user's library with its watch progress. */
export async function getLibrary(userId: number): Promise<LibraryShow[]> {
  const userShows = await db.userShow.findMany({
    where: { userId },
    include: { show: true },
  });
  if (userShows.length === 0) return [];

  const showIds = userShows.map((u) => u.showId);
  const [episodes, watchedRows] = await Promise.all([
    db.episode.findMany({
      where: { showId: { in: showIds } },
      select: {
        id: true,
        showId: true,
        season: true,
        number: true,
        name: true,
        airDate: true,
      },
      orderBy: [{ season: "asc" }, { number: "asc" }],
    }),
    db.watchedEpisode.findMany({
      where: { userId, showId: { in: showIds } },
      select: { episodeId: true, showId: true, watchedAt: true },
    }),
  ]);

  const now = today();
  const watchedIds = new Set(watchedRows.map((w) => w.episodeId));
  const lastWatched = new Map<number, Date>();
  for (const w of watchedRows) {
    const prev = lastWatched.get(w.showId);
    if (!prev || w.watchedAt > prev) lastWatched.set(w.showId, w.watchedAt);
  }
  const episodesByShow = new Map<number, typeof episodes>();
  for (const ep of episodes) {
    const list = episodesByShow.get(ep.showId);
    if (list) list.push(ep);
    else episodesByShow.set(ep.showId, [ep]);
  }

  return userShows.map((u) => {
    let aired = 0;
    let watched = 0;
    let next: EpisodeRef | null = null;
    let upcoming: EpisodeRef | null = null;
    for (const ep of episodesByShow.get(u.showId) ?? []) {
      if (hasAired(ep.airDate, now)) {
        aired++;
        if (watchedIds.has(ep.id)) watched++;
        else next ??= ep;
      } else if (ep.airDate && (!upcoming || ep.airDate < upcoming.airDate!)) {
        upcoming = ep;
      }
    }
    return {
      showId: u.showId,
      name: u.show.name,
      posterPath: u.show.posterPath,
      status: u.status as ShowStatus,
      ended: isEnded(u.show.tmdbStatus),
      aired,
      watched,
      next,
      upcoming,
      lastWatchedAt: lastWatched.get(u.showId) ?? null,
      addedAt: u.addedAt,
    };
  });
}

/** Ids of the shows in the user's library, for marking search results. */
export async function getFollowedShowIds(userId: number): Promise<Set<number>> {
  const rows = await db.userShow.findMany({
    where: { userId },
    select: { showId: true },
  });
  return new Set(rows.map((r) => r.showId));
}

export type ShowPageEpisode = EpisodeRef & {
  overview: string;
  runtime: number | null;
  aired: boolean;
  watched: boolean;
};

/** Everything the show page needs. Null when the show is not stored locally. */
export async function getShowPage(userId: number, showId: number) {
  const show = await db.show.findUnique({ where: { id: showId } });
  if (!show) return null;

  const [episodes, watchedRows, userShow] = await Promise.all([
    db.episode.findMany({
      where: { showId },
      orderBy: [{ season: "asc" }, { number: "asc" }],
    }),
    db.watchedEpisode.findMany({
      where: { userId, showId },
      select: { episodeId: true },
    }),
    db.userShow.findUnique({
      where: { userId_showId: { userId, showId } },
    }),
  ]);

  const now = today();
  const watchedIds = new Set(watchedRows.map((w) => w.episodeId));
  const seasons = new Map<number, ShowPageEpisode[]>();
  for (const ep of episodes) {
    const row: ShowPageEpisode = {
      id: ep.id,
      season: ep.season,
      number: ep.number,
      name: ep.name,
      airDate: ep.airDate,
      overview: ep.overview,
      runtime: ep.runtime,
      aired: hasAired(ep.airDate, now),
      watched: watchedIds.has(ep.id),
    };
    const list = seasons.get(ep.season);
    if (list) list.push(row);
    else seasons.set(ep.season, [row]);
  }

  return {
    show: {
      id: show.id,
      name: show.name,
      overview: show.overview,
      posterPath: show.posterPath,
      backdropPath: show.backdropPath,
      firstAirDate: show.firstAirDate,
      tmdbStatus: show.tmdbStatus,
      genres: JSON.parse(show.genres) as string[],
      networks: JSON.parse(show.networks) as string[],
      voteAverage: show.voteAverage,
    },
    status: (userShow?.status ?? null) as ShowStatus | null,
    seasons: [...seasons.entries()].map(([season, eps]) => ({
      season,
      episodes: eps,
    })),
  };
}
