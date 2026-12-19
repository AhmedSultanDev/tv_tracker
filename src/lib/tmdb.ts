import { cacheLife } from "next/cache";

const BASE = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function tmdb<T>(
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) {
    throw new Error("TMDB_READ_TOKEN is missing. Add it to .env.local.");
  }
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, accept: "application/json" },
  });
  if (!res.ok) {
    throw new TmdbError(res.status, `TMDB ${res.status} for ${path}`);
  }
  return res.json() as Promise<T>;
}

export type TmdbShowSummary = {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  vote_average: number;
};

export type TmdbEpisode = {
  id: number;
  name: string;
  overview: string;
  air_date: string | null;
  episode_number: number;
  season_number: number;
  runtime: number | null;
  still_path: string | null;
};

export type TmdbShowDetails = TmdbShowSummary & {
  status: string;
  genres: { id: number; name: string }[];
  networks: { id: number; name: string }[];
  episode_run_time: number[];
  seasons: { season_number: number; episode_count: number }[];
};

export async function searchShows(query: string): Promise<TmdbShowSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbShowSummary[] }>("/search/tv", {
    query,
    include_adult: "false",
  });
  return data.results;
}

export async function trendingShows(): Promise<TmdbShowSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbShowSummary[] }>("/trending/tv/week");
  return data.results;
}

/**
 * Full show details plus every episode of every regular season.
 * Not cached: the sync layer decides how often to call this.
 * Specials (season 0) are skipped so they never block progress.
 */
export async function fetchShowWithEpisodes(
  id: number,
): Promise<{ details: TmdbShowDetails; episodes: TmdbEpisode[] }> {
  const details = await tmdb<TmdbShowDetails>(`/tv/${id}`);
  const seasonNumbers = details.seasons
    .map((s) => s.season_number)
    .filter((n) => n > 0);

  // TMDB allows at most 20 appended sub-requests per call.
  const chunks: number[][] = [];
  for (let i = 0; i < seasonNumbers.length; i += 20) {
    chunks.push(seasonNumbers.slice(i, i + 20));
  }
  const responses = await Promise.all(
    chunks.map((chunk) =>
      tmdb<Record<string, { episodes?: TmdbEpisode[] }>>(`/tv/${id}`, {
        append_to_response: chunk.map((n) => `season/${n}`).join(","),
      }),
    ),
  );

  const episodes: TmdbEpisode[] = [];
  chunks.forEach((chunk, i) => {
    for (const n of chunk) {
      episodes.push(...(responses[i][`season/${n}`]?.episodes ?? []));
    }
  });
  return { details, episodes };
}

export type TmdbMovieSummary = {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
};

export type TmdbMovieDetails = TmdbMovieSummary & {
  status: string;
  runtime: number | null;
  genres: { id: number; name: string }[];
};

export async function searchMovies(query: string): Promise<TmdbMovieSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbMovieSummary[] }>("/search/movie", {
    query,
    include_adult: "false",
  });
  return data.results;
}

export async function trendingMovies(): Promise<TmdbMovieSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbMovieSummary[] }>(
    "/trending/movie/week",
  );
  return data.results;
}

/** Not cached: the sync layer decides how often to call this. */
export function fetchMovie(id: number): Promise<TmdbMovieDetails> {
  return tmdb<TmdbMovieDetails>(`/movie/${id}`);
}

/** TMDB's ready-made show lists, for the Discover page. */
export async function listShows(
  kind: "popular" | "top_rated" | "on_the_air",
): Promise<TmdbShowSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbShowSummary[] }>(`/tv/${kind}`);
  return data.results;
}

/** TMDB's ready-made movie lists, for the Discover page. */
export async function listMovies(
  kind: "popular" | "top_rated" | "upcoming" | "now_playing",
): Promise<TmdbMovieSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbMovieSummary[] }>(`/movie/${kind}`);
  return data.results;
}

export async function showRecommendations(
  id: number,
): Promise<TmdbShowSummary[]> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{ results: TmdbShowSummary[] }>(
    `/tv/${id}/recommendations`,
  );
  return data.results;
}

export function posterUrl(path: string | null | undefined, size = "w342") {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}
