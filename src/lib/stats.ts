import { db } from "@/lib/db";

export type Ranked = { label: string; href?: string; value: number };

export type Stats = {
  /** Minutes, rewatches included. */
  episodeMinutes: number;
  movieMinutes: number;
  /** Distinct episodes watched. */
  episodes: number;
  /** Extra viewings beyond the first, episodes and movies together. */
  rewatches: number;
  shows: number;
  movies: number;
  byShow: Ranked[];
  byGenre: Ranked[];
  byNetwork: Ranked[];
  /** How many titles got each star rating, five stars first. */
  ratings: Ranked[];
  rated: number;
  /** The last twelve months, oldest first. key is YYYY-MM. */
  byMonth: { key: string; minutes: number }[];
};

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function top(map: Map<string, Ranked>, count: number) {
  return [...map.values()]
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, count);
}

export async function getStats(userId: number): Promise<Stats> {
  const [watched, movies] = await Promise.all([
    db.watchedEpisode.findMany({
      where: { userId },
      select: {
        watchedAt: true,
        count: true,
        rating: true,
        episode: {
          select: {
            runtime: true,
            show: {
              select: { id: true, name: true, genres: true, networks: true },
            },
          },
        },
      },
    }),
    db.userMovie.findMany({
      where: { userId, status: "WATCHED" },
      select: {
        watchedAt: true,
        watchCount: true,
        rating: true,
        movie: { select: { runtime: true, genres: true } },
      },
    }),
  ]);

  const byShow = new Map<string, Ranked>();
  const byGenre = new Map<string, Ranked>();
  const byNetwork = new Map<string, Ranked>();
  const stars = [0, 0, 0, 0, 0, 0];
  const months = new Map<string, number>();
  const cursor = new Date();
  cursor.setDate(1);
  cursor.setMonth(cursor.getMonth() - 11);
  for (let i = 0; i < 12; i++) {
    months.set(monthKey(cursor), 0);
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const add = (map: Map<string, Ranked>, key: string, row: Ranked) => {
    const current = map.get(key);
    if (current) current.value += row.value;
    else map.set(key, row);
  };
  const addMonth = (date: Date | null, minutes: number) => {
    if (!date) return;
    const key = monthKey(date);
    if (months.has(key)) months.set(key, months.get(key)! + minutes);
  };
  const jsonCache = new Map<string, string[]>();
  const parseList = (json: string) => {
    let list = jsonCache.get(json);
    if (!list) jsonCache.set(json, (list = JSON.parse(json) as string[]));
    return list;
  };
  const rate = (rating: number | null) => {
    if (rating && rating >= 1 && rating <= 5) stars[rating]++;
  };

  let episodeMinutes = 0;
  let rewatches = 0;
  for (const w of watched) {
    const minutes = (w.episode.runtime ?? 0) * w.count;
    const show = w.episode.show;
    episodeMinutes += minutes;
    rewatches += w.count - 1;
    rate(w.rating);
    add(byShow, String(show.id), {
      label: show.name,
      href: `/show/${show.id}`,
      value: minutes,
    });
    for (const genre of parseList(show.genres)) {
      add(byGenre, genre, { label: genre, value: minutes });
    }
    // The first network is the show's home; later ones are usually re-airings.
    const network = parseList(show.networks)[0];
    if (network) add(byNetwork, network, { label: network, value: minutes });
    // A rewatch has no date of its own, so only the first viewing is dated.
    addMonth(w.watchedAt, w.episode.runtime ?? 0);
  }

  let movieMinutes = 0;
  for (const m of movies) {
    const minutes = (m.movie.runtime ?? 0) * m.watchCount;
    movieMinutes += minutes;
    rewatches += m.watchCount - 1;
    rate(m.rating);
    for (const genre of parseList(m.movie.genres)) {
      add(byGenre, genre, { label: genre, value: minutes });
    }
    addMonth(m.watchedAt, m.movie.runtime ?? 0);
  }

  return {
    episodeMinutes,
    movieMinutes,
    episodes: watched.length,
    rewatches,
    shows: new Set(watched.map((w) => w.episode.show.id)).size,
    movies: movies.length,
    byShow: top(byShow, 8),
    byGenre: top(byGenre, 8),
    byNetwork: top(byNetwork, 8),
    ratings: [5, 4, 3, 2, 1].map((n) => ({
      label: `${n} star${n === 1 ? "" : "s"}`,
      value: stars[n],
    })),
    rated: stars.reduce((a, b) => a + b, 0),
    byMonth: [...months.entries()].map(([key, minutes]) => ({ key, minutes })),
  };
}
