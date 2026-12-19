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
  vote_count?: number;
  genre_ids?: number[];
  origin_country?: string[];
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
  origin_country?: string[];
  networks: { id: number; name: string }[];
  episode_run_time: number[];
  seasons: { season_number: number; episode_count: number }[];
};

/** One page of search results (TMDB serves 20 per page) and the full count. */
export type SearchPage<T> = { results: T[]; total: number; pages: number };

type TmdbPaged<T> = { results: T[]; total_results: number; total_pages: number };

export async function searchShows(
  query: string,
  page = 1,
  year = "",
): Promise<SearchPage<TmdbShowSummary>> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<TmdbPaged<TmdbShowSummary>>("/search/tv", {
    query,
    include_adult: "false",
    page: String(page),
    ...(year ? { first_air_date_year: year } : {}),
  });
  return { results: data.results, total: data.total_results, pages: data.total_pages };
}

export async function trendingShows(): Promise<TmdbShowSummary[]> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<{ results: TmdbShowSummary[] }>("/trending/tv/week");
  return data.results;
}

/**
 * Full show details plus every episode of every season, specials
 * (season 0) included. Not cached: the sync layer decides how often to
 * call this. Whether specials count is a per-show choice made later.
 */
export async function fetchShowWithEpisodes(
  id: number,
): Promise<{ details: TmdbShowDetails; episodes: TmdbEpisode[] }> {
  const details = await tmdb<TmdbShowDetails>(`/tv/${id}`);
  const seasonNumbers = details.seasons.map((s) => s.season_number);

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
  vote_count?: number;
  genre_ids?: number[];
};

export type TmdbMovieDetails = TmdbMovieSummary & {
  status: string;
  runtime: number | null;
  genres: { id: number; name: string }[];
  origin_country?: string[];
};

export async function searchMovies(
  query: string,
  page = 1,
  year = "",
): Promise<SearchPage<TmdbMovieSummary>> {
  "use cache";
  cacheLife("hours");
  const data = await tmdb<TmdbPaged<TmdbMovieSummary>>("/search/movie", {
    query,
    include_adult: "false",
    page: String(page),
    ...(year ? { primary_release_year: year } : {}),
  });
  return { results: data.results, total: data.total_results, pages: data.total_pages };
}

/** First and last day of a year, or of one month in it. */
function dateRange(year: string, month: string): [string, string] {
  if (!month) return [`${year}-01-01`, `${year}-12-31`];
  const mm = month.padStart(2, "0");
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  return [`${year}-${mm}-01`, `${year}-${mm}-${lastDay}`];
}

/**
 * Browse TMDB by genre, country of origin and release date, most popular
 * first. Empty strings and null mean "any". A month needs a year.
 */
export async function discoverTitles<K extends "tv" | "movie">(
  kind: K,
  genreId: number | null,
  country: string,
  year: string,
  month: string,
  minScore: string,
  page = 1,
): Promise<SearchPage<K extends "tv" ? TmdbShowSummary : TmdbMovieSummary>> {
  "use cache";
  cacheLife("hours");
  const params: Record<string, string> = {
    include_adult: "false",
    sort_by: "popularity.desc",
    page: String(page),
  };
  if (genreId) params.with_genres = String(genreId);
  if (country) params.with_origin_country = country;
  // No minimum number of votes: new releases have few, and the popularity
  // order already keeps barely-voted titles at the end.
  if (minScore) params["vote_average.gte"] = minScore;
  if (year) {
    const [from, to] = dateRange(year, month);
    const field = kind === "tv" ? "first_air_date" : "primary_release_date";
    params[`${field}.gte`] = from;
    params[`${field}.lte`] = to;
  }
  const data = await tmdb<
    TmdbPaged<K extends "tv" ? TmdbShowSummary : TmdbMovieSummary>
  >(`/discover/${kind}`, params);
  return { results: data.results, total: data.total_results, pages: data.total_pages };
}

/** TMDB's genres. Shows and movies have different lists. */
export async function genreList(
  kind: "tv" | "movie",
): Promise<{ id: number; name: string }[]> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{ genres: { id: number; name: string }[] }>(
    `/genre/${kind}/list`,
  );
  return data.genres;
}

/** Every country TMDB knows, by English name. */
export async function countryList(): Promise<{ code: string; name: string }[]> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{ iso_3166_1: string; english_name: string }[]>(
    "/configuration/countries",
  );
  return data
    .map((c) => ({ code: c.iso_3166_1, name: c.english_name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Movie search results carry no country, so it is looked up per movie. */
export async function movieCountries(id: number): Promise<string[]> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{ origin_country?: string[] }>(`/movie/${id}`);
  return data.origin_country ?? [];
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
  return suggestions<TmdbShowSummary>("tv", id);
}

export type CastMember = {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
};

export type Provider = { id: number; name: string; logoPath: string | null };

export type WatchOptions = {
  /** Page listing every option for this title in the region. */
  link: string | null;
  stream: Provider[];
  free: Provider[];
  rent: Provider[];
  buy: Provider[];
};

export type Trailer = { key: string; name: string };

export type Extras = {
  cast: CastMember[];
  watch: WatchOptions;
  trailer: Trailer | null;
};

type TmdbVideos = {
  results?: {
    key: string;
    name: string;
    site: string;
    type: string;
    official?: boolean;
    iso_639_1?: string;
  }[];
};

/** The best YouTube trailer on offer: official and in English first. */
function pickTrailer(data: TmdbVideos | undefined): Trailer | null {
  const rank = (v: NonNullable<TmdbVideos["results"]>[number]) =>
    (v.type === "Trailer" ? 0 : 4) + (v.official ? 0 : 2) + (v.iso_639_1 === "en" ? 0 : 1);
  const best = (data?.results ?? [])
    .filter(
      (v) =>
        v.site === "YouTube" &&
        (v.type === "Trailer" || v.type === "Teaser") &&
        /^[\w-]{6,20}$/.test(v.key),
    )
    .sort((a, b) => rank(a) - rank(b))[0];
  return best ? { key: best.key, name: best.name } : null;
}

/** Titles TMDB suggests for people who liked this one. */
async function suggestions<T>(kind: "tv" | "movie", id: number): Promise<T[]> {
  const recommended = await tmdb<{ results: T[] }>(`/${kind}/${id}/recommendations`);
  if (recommended.results.length > 0) return recommended.results;
  // Little-known titles often have no recommendations but do have lookalikes.
  const similar = await tmdb<{ results: T[] }>(`/${kind}/${id}/similar`);
  return similar.results;
}

export async function movieRecommendations(id: number): Promise<TmdbMovieSummary[]> {
  "use cache";
  cacheLife("days");
  return suggestions<TmdbMovieSummary>("movie", id);
}

type TmdbProvider = {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
};
type TmdbRegionProviders = {
  link?: string;
  flatrate?: TmdbProvider[];
  free?: TmdbProvider[];
  ads?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
};
type TmdbWatchProviders = { results?: Record<string, TmdbRegionProviders> };

function watchOptions(data: TmdbWatchProviders | undefined, region: string): WatchOptions {
  const entry = data?.results?.[region];
  const list = (items: TmdbProvider[] | undefined): Provider[] =>
    (items ?? []).map((p) => ({
      id: p.provider_id,
      name: p.provider_name,
      logoPath: p.logo_path,
    }));
  const stream = list(entry?.flatrate);
  const seen = new Set(stream.map((p) => p.id));
  return {
    link: entry?.link ?? null,
    stream,
    // "free" and "with ads" are both no-cost; skip ones already under stream.
    free: [...list(entry?.free), ...list(entry?.ads)].filter(
      (p) => !seen.has(p.id) && seen.add(p.id),
    ),
    rent: list(entry?.rent),
    buy: list(entry?.buy),
  };
}

/** Main cast and where-to-watch options for a show. */
export async function getShowExtras(id: number, region: string): Promise<Extras> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{
    aggregate_credits?: {
      cast: {
        id: number;
        name: string;
        profile_path: string | null;
        roles: { character: string; episode_count: number }[];
      }[];
    };
    "watch/providers"?: TmdbWatchProviders;
    videos?: TmdbVideos;
  }>(`/tv/${id}`, {
    append_to_response: "aggregate_credits,watch/providers,videos",
  });
  return {
    cast: (data.aggregate_credits?.cast ?? []).slice(0, 14).map((c) => ({
      id: c.id,
      name: c.name,
      character:
        [...c.roles].sort((a, b) => b.episode_count - a.episode_count)[0]
          ?.character ?? "",
      profilePath: c.profile_path,
    })),
    watch: watchOptions(data["watch/providers"], region),
    trailer: pickTrailer(data.videos),
  };
}

/** Main cast and where-to-watch options for a movie. */
export async function getMovieExtras(id: number, region: string): Promise<Extras> {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{
    credits?: {
      cast: {
        id: number;
        name: string;
        character: string;
        profile_path: string | null;
      }[];
    };
    "watch/providers"?: TmdbWatchProviders;
    videos?: TmdbVideos;
  }>(`/movie/${id}`, { append_to_response: "credits,watch/providers,videos" });
  return {
    cast: (data.credits?.cast ?? []).slice(0, 14).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character ?? "",
      profilePath: c.profile_path,
    })),
    watch: watchOptions(data["watch/providers"], region),
    trailer: pickTrailer(data.videos),
  };
}

/** TMDB show id for a TheTVDB show id, used when importing other apps' data. */
export async function findShowByTvdbId(tvdbId: number): Promise<number | null> {
  const data = await tmdb<{ tv_results: { id: number }[] }>(`/find/${tvdbId}`, {
    external_source: "tvdb_id",
  });
  return data.tv_results[0]?.id ?? null;
}

/** TMDB movie id for an IMDb id such as "tt1649418", for imports. */
export async function findMovieByImdbId(imdbId: string): Promise<number | null> {
  const data = await tmdb<{ movie_results: { id: number }[] }>(`/find/${imdbId}`, {
    external_source: "imdb_id",
  });
  return data.movie_results[0]?.id ?? null;
}

/** Uncached movie search with an optional release year, for imports. */
export async function findMovieByName(
  name: string,
  year?: number,
): Promise<TmdbMovieSummary | null> {
  const params: Record<string, string> = { query: name, include_adult: "false" };
  if (year) params.primary_release_year = String(year);
  const data = await tmdb<{ results: TmdbMovieSummary[] }>("/search/movie", params);
  return data.results[0] ?? null;
}

/** Uncached show search, for imports. Prefers an exact name match. */
export async function findShowByName(name: string): Promise<number | null> {
  const data = await tmdb<{ results: TmdbShowSummary[] }>("/search/tv", {
    query: name,
    include_adult: "false",
  });
  const wanted = name.trim().toLowerCase();
  const exact = data.results.find((r) => r.name.trim().toLowerCase() === wanted);
  return (exact ?? data.results[0])?.id ?? null;
}

export function posterUrl(path: string | null | undefined, size = "w342") {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}
