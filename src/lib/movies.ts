import { db } from "@/lib/db";
import type { MovieStatus } from "@/lib/statuses";

export type LibraryMovie = {
  movieId: number;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  status: MovieStatus;
  addedAt: Date;
  watchedAt: Date | null;
};

/** Every movie in the user's library. */
export async function getMovieLibrary(userId: number): Promise<LibraryMovie[]> {
  const rows = await db.userMovie.findMany({
    where: { userId },
    include: { movie: true },
  });
  return rows.map((r) => ({
    movieId: r.movieId,
    title: r.movie.title,
    posterPath: r.movie.posterPath,
    releaseDate: r.movie.releaseDate,
    runtime: r.movie.runtime,
    status: r.status as MovieStatus,
    addedAt: r.addedAt,
    watchedAt: r.watchedAt,
  }));
}

/** Status of each movie in the user's library, for marking search results. */
export async function getMovieStatuses(
  userId: number,
): Promise<Map<number, MovieStatus>> {
  const rows = await db.userMovie.findMany({
    where: { userId },
    select: { movieId: true, status: true },
  });
  return new Map(rows.map((r) => [r.movieId, r.status as MovieStatus]));
}

/** Everything the movie page needs. Null when the movie is not stored locally. */
export async function getMoviePage(userId: number, movieId: number) {
  const [movie, userMovie] = await Promise.all([
    db.movie.findUnique({ where: { id: movieId } }),
    db.userMovie.findUnique({
      where: { userId_movieId: { userId, movieId } },
    }),
  ]);
  if (!movie) return null;
  return {
    movie: { ...movie, genres: JSON.parse(movie.genres) as string[] },
    status: (userMovie?.status ?? null) as MovieStatus | null,
    watchedAt: userMovie?.watchedAt ?? null,
  };
}
