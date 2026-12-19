import { db } from "@/lib/db";
import { parseList } from "@/lib/filters";
import type { MovieStatus } from "@/lib/statuses";

export type LibraryMovie = {
  movieId: number;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  genres: string[];
  countries: string[];
  /** TMDB's average score out of 10. */
  score: number;
  votes: number;
  runtime: number | null;
  status: MovieStatus;
  favorite: boolean;
  rating: number | null;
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
    genres: parseList(r.movie.genres),
    countries: parseList(r.movie.originCountry),
    score: r.movie.voteAverage,
    votes: r.movie.voteCount,
    runtime: r.movie.runtime,
    status: r.status as MovieStatus,
    favorite: r.favorite,
    rating: r.rating,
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
    favorite: userMovie?.favorite ?? false,
    watchCount: userMovie?.watchCount ?? 1,
    rating: userMovie?.rating ?? null,
    emotion: userMovie?.emotion ?? null,
  };
}
