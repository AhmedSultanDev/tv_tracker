import { db } from "@/lib/db";
import { hasAired, today } from "@/lib/dates";
import { parseList } from "@/lib/filters";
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
  firstAirDate: string | null;
  genres: string[];
  countries: string[];
  /** TMDB's average score out of 10. */
  score: number;
  votes: number;
  status: ShowStatus;
  favorite: boolean;
  ended: boolean;
  /** Episodes that have aired. */
  aired: number;
  /** Aired episodes the user has watched. */
  watched: number;
  /** Runtime of the aired episodes not watched yet. */
  minutesLeft: number;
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

/**
 * Watch order: regular seasons first, then specials (season 0). Specials
 * sit at the end so they never hold up progress through the main story.
 */
export function inWatchOrder<T extends { season: number; number: number }>(
  episodes: T[],
): T[] {
  const rank = (season: number) => (season === 0 ? Number.MAX_SAFE_INTEGER : season);
  return [...episodes].sort(
    (a, b) => rank(a.season) - rank(b.season) || a.number - b.number,
  );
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
        runtime: true,
      },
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
    let minutesLeft = 0;
    let next: EpisodeRef | null = null;
    let upcoming: EpisodeRef | null = null;
    const counted = (episodesByShow.get(u.showId) ?? []).filter(
      (ep) => ep.season > 0 || u.includeSpecials,
    );
    for (const ep of inWatchOrder(counted)) {
      if (hasAired(ep.airDate, now)) {
        aired++;
        if (watchedIds.has(ep.id)) watched++;
        else {
          next ??= ep;
          minutesLeft += ep.runtime ?? 0;
        }
      } else if (ep.airDate && (!upcoming || ep.airDate < upcoming.airDate!)) {
        upcoming = ep;
      }
    }
    return {
      showId: u.showId,
      name: u.show.name,
      posterPath: u.show.posterPath,
      firstAirDate: u.show.firstAirDate,
      genres: parseList(u.show.genres),
      countries: parseList(u.show.originCountry),
      score: u.show.voteAverage,
      votes: u.show.voteCount,
      status: u.status as ShowStatus,
      favorite: u.favorite,
      ended: isEnded(u.show.tmdbStatus),
      aired,
      watched,
      minutesLeft,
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
  runtime: number | null;
  aired: boolean;
  watched: boolean;
  rating: number | null;
};

/** Everything the show page needs. Null when the show is not stored locally. */
export async function getShowPage(userId: number, showId: number) {
  const show = await db.show.findUnique({ where: { id: showId } });
  if (!show) return null;

  const [episodes, watchedRows, userShow] = await Promise.all([
    db.episode.findMany({ where: { showId } }),
    db.watchedEpisode.findMany({
      where: { userId, showId },
      select: { episodeId: true, rating: true },
    }),
    db.userShow.findUnique({
      where: { userId_showId: { userId, showId } },
    }),
  ]);

  const now = today();
  const includeSpecials = userShow?.includeSpecials ?? false;
  const watchedById = new Map(watchedRows.map((w) => [w.episodeId, w]));
  const seasons = new Map<number, ShowPageEpisode[]>();
  let minutesLeft = 0;
  for (const ep of inWatchOrder(episodes)) {
    if (ep.season === 0 && !includeSpecials) continue;
    const watched = watchedById.get(ep.id);
    const row: ShowPageEpisode = {
      id: ep.id,
      season: ep.season,
      number: ep.number,
      name: ep.name,
      airDate: ep.airDate,
      runtime: ep.runtime,
      aired: hasAired(ep.airDate, now),
      watched: watched !== undefined,
      rating: watched?.rating ?? null,
    };
    if (row.aired && !row.watched) minutesLeft += ep.runtime ?? 0;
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
      voteCount: show.voteCount,
    },
    status: (userShow?.status ?? null) as ShowStatus | null,
    favorite: userShow?.favorite ?? false,
    includeSpecials,
    hasSpecials: episodes.some((e) => e.season === 0),
    minutesLeft,
    seasons: [...seasons.entries()].map(([season, eps]) => ({
      season,
      episodes: eps,
    })),
  };
}

/** One episode with the user's watch record, plus its neighbours. */
export async function getEpisodePage(
  userId: number,
  showId: number,
  season: number,
  number: number,
) {
  const episode = await db.episode.findUnique({
    where: { showId_season_number: { showId, season, number } },
    include: {
      show: { select: { id: true, name: true, backdropPath: true } },
      watched: { where: { userId } },
    },
  });
  if (!episode) return null;

  const siblings = await db.episode.findMany({
    where: { showId, season },
    select: { number: true },
    orderBy: { number: "asc" },
  });
  const index = siblings.findIndex((s) => s.number === number);
  const record = episode.watched[0] ?? null;

  return {
    episode: {
      id: episode.id,
      season: episode.season,
      number: episode.number,
      name: episode.name,
      overview: episode.overview,
      airDate: episode.airDate,
      runtime: episode.runtime,
      stillPath: episode.stillPath,
      aired: hasAired(episode.airDate, today()),
    },
    show: episode.show,
    record: record && {
      watchedAt: record.watchedAt,
      count: record.count,
      rating: record.rating,
      emotion: record.emotion,
      favoriteCharacter: record.favoriteCharacter,
    },
    previous: siblings[index - 1]?.number ?? null,
    next: siblings[index + 1]?.number ?? null,
  };
}
