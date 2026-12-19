import { db } from "@/lib/db";

export type Ranked = { label: string; href?: string; minutes: number };

export type Stats = {
  episodeMinutes: number;
  movieMinutes: number;
  episodes: number;
  shows: number;
  movies: number;
  byShow: Ranked[];
  byGenre: Ranked[];
  /** The last twelve months, oldest first. key is YYYY-MM. */
  byMonth: { key: string; minutes: number }[];
};

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function top(map: Map<string, Ranked>, count: number) {
  return [...map.values()]
    .filter((r) => r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, count);
}

export async function getStats(userId: number): Promise<Stats> {
  const [watched, movies] = await Promise.all([
    db.watchedEpisode.findMany({
      where: { userId },
      select: {
        watchedAt: true,
        episode: {
          select: {
            runtime: true,
            show: { select: { id: true, name: true, genres: true } },
          },
        },
      },
    }),
    db.userMovie.findMany({
      where: { userId, status: "WATCHED" },
      select: {
        watchedAt: true,
        movie: { select: { runtime: true, genres: true } },
      },
    }),
  ]);

  const byShow = new Map<string, Ranked>();
  const byGenre = new Map<string, Ranked>();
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
    if (current) current.minutes += row.minutes;
    else map.set(key, row);
  };
  const addMonth = (date: Date | null, minutes: number) => {
    if (!date) return;
    const key = monthKey(date);
    if (months.has(key)) months.set(key, months.get(key)! + minutes);
  };
  const genreCache = new Map<string, string[]>();
  const parseGenres = (json: string) => {
    let list = genreCache.get(json);
    if (!list) genreCache.set(json, (list = JSON.parse(json) as string[]));
    return list;
  };

  let episodeMinutes = 0;
  for (const w of watched) {
    const minutes = w.episode.runtime ?? 0;
    const show = w.episode.show;
    episodeMinutes += minutes;
    add(byShow, String(show.id), {
      label: show.name,
      href: `/show/${show.id}`,
      minutes,
    });
    for (const genre of parseGenres(show.genres)) {
      add(byGenre, genre, { label: genre, minutes });
    }
    addMonth(w.watchedAt, minutes);
  }

  let movieMinutes = 0;
  for (const m of movies) {
    const minutes = m.movie.runtime ?? 0;
    movieMinutes += minutes;
    for (const genre of parseGenres(m.movie.genres)) {
      add(byGenre, genre, { label: genre, minutes });
    }
    addMonth(m.watchedAt, minutes);
  }

  return {
    episodeMinutes,
    movieMinutes,
    episodes: watched.length,
    shows: new Set(watched.map((w) => w.episode.show.id)).size,
    movies: movies.length,
    byShow: top(byShow, 8),
    byGenre: top(byGenre, 8),
    byMonth: [...months.entries()].map(([key, minutes]) => ({ key, minutes })),
  };
}
