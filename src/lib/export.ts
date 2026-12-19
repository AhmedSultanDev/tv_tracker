import { db } from "@/lib/db";
import type { Backup, ImportList } from "@/lib/backup";

/** The user's whole library as one restorable document. */
export async function buildBackup(userId: number): Promise<Backup> {
  const [shows, watched, movies, lists] = await Promise.all([
    db.userShow.findMany({
      where: { userId },
      include: { show: { select: { name: true } } },
    }),
    db.watchedEpisode.findMany({
      where: { userId },
      include: { episode: { select: { season: true, number: true } } },
    }),
    db.userMovie.findMany({
      where: { userId },
      include: { movie: { select: { title: true, releaseDate: true } } },
    }),
    db.list.findMany({
      where: { userId },
      include: { items: { orderBy: { addedAt: "asc" } } },
    }),
  ]);

  const byShow = new Map<number, typeof watched>();
  for (const w of watched) {
    const list = byShow.get(w.showId);
    if (list) list.push(w);
    else byShow.set(w.showId, [w]);
  }

  return {
    app: "cue",
    version: 1,
    exportedAt: new Date().toISOString(),
    shows: shows.map((s) => ({
      tmdbId: s.showId,
      name: s.show.name,
      status: s.status,
      favorite: s.favorite,
      includeSpecials: s.includeSpecials,
      addedAt: s.addedAt.toISOString(),
      episodes: (byShow.get(s.showId) ?? [])
        .sort(
          (a, b) =>
            a.episode.season - b.episode.season ||
            a.episode.number - b.episode.number,
        )
        .map((w) => ({
          s: w.episode.season,
          e: w.episode.number,
          at: w.watchedAt.toISOString(),
          ...(w.count > 1 ? { count: w.count } : {}),
          ...(w.rating ? { rating: w.rating } : {}),
          ...(w.emotion ? { emotion: w.emotion } : {}),
          ...(w.favoriteCharacter ? { character: w.favoriteCharacter } : {}),
        })),
    })),
    movies: movies.map((m) => ({
      tmdbId: m.movieId,
      name: m.movie.title,
      ...(m.movie.releaseDate
        ? { year: Number(m.movie.releaseDate.slice(0, 4)) }
        : {}),
      status: m.status,
      addedAt: m.addedAt.toISOString(),
      ...(m.watchedAt ? { at: m.watchedAt.toISOString() } : {}),
      ...(m.favorite ? { favorite: true } : {}),
      ...(m.watchCount > 1 ? { count: m.watchCount } : {}),
      ...(m.rating ? { rating: m.rating } : {}),
      ...(m.emotion ? { emotion: m.emotion } : {}),
    })),
    lists: lists.map((l) => ({
      name: l.name,
      items: l.items.flatMap((i): ImportList["items"] =>
        i.showId
          ? [{ type: "show", tmdbId: i.showId }]
          : i.movieId
            ? [{ type: "movie", tmdbId: i.movieId }]
            : [],
      ),
    })),
  };
}
