import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddShowButton } from "@/components/AddShowButton";
import { LibraryFilters } from "@/components/LibraryFilters";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SearchBox, SearchBoxFallback } from "@/components/SearchBox";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { ShowMoreButton } from "@/components/ShowMoreButton";
import { hasFilters, readFilters } from "@/lib/filters";
import { getFollowedShowIds } from "@/lib/library";
import { getMovieStatuses } from "@/lib/movies";
import {
  countryList,
  discoverTitles,
  genreList,
  movieCountries,
  searchMovies,
  searchShows,
  trendingMovies,
  trendingShows,
  type SearchPage as Paged,
  type TmdbMovieSummary,
  type TmdbShowSummary,
} from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Search" };

/** TMDB serves 20 results a page; this caps one search at 400 results. */
const MAX_PAGES = 20;

type SearchParams = Promise<{
  q?: string | string[];
  type?: string | string[];
  more?: string | string[];
  genre?: string | string[];
  country?: string | string[];
  year?: string | string[];
  month?: string | string[];
  rating?: string | string[];
}>;

export default function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Search</h1>
      <Suspense fallback={<SearchBoxFallback />}>
        <SearchBox />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : (value ?? "");
}

const asPage = <T,>(results: T[]): Paged<T> => ({
  results,
  total: results.length,
  pages: 1,
});

/**
 * Pages 2..count of a search, appended to the first page. Each page is
 * cached separately, so "Show more" only fetches the one new page.
 */
async function withMorePages<T extends { id: number }>(
  firstPage: Paged<T>,
  count: number,
  fetchPage: (page: number) => Promise<Paged<T>>,
): Promise<T[]> {
  const last = Math.min(count, firstPage.pages);
  const rest = await Promise.all(
    Array.from({ length: Math.max(last - 1, 0) }, (_, i) => fetchPage(i + 2)),
  );
  // TMDB occasionally repeats a title across pages.
  const seen = new Set<number>();
  return [firstPage, ...rest]
    .flatMap((p) => p.results)
    .filter((r) => !seen.has(r.id) && seen.add(r.id));
}

/**
 * A name search on TMDB can only be narrowed by year. Genre, country,
 * month and score are applied here to the results already loaded, so more pages are
 * fetched at a time to have enough left after filtering.
 */
const PAGES_WHEN_NARROWING = 5;

const FIRST_YEAR = 1920;

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 100);
  const tab = first(params.type) === "movies" ? "movies" : "shows";
  const kind = tab === "shows" ? "tv" : "movie";

  const [genres, countries, userId] = await Promise.all([
    genreList(kind),
    countryList(),
    getCurrentUserId(),
  ]);
  const asked = readFilters(params);
  // Shows and movies have different genres; one that does not exist on
  // this tab is dropped. A month only means something within a year.
  const genre = genres.find((g) => g.name === asked.genre) ?? null;
  const filters = {
    ...asked,
    genre: genre?.name ?? "",
    month: asked.year ? asked.month : "",
  };
  const filtered = hasFilters(filters);
  const narrowing = Boolean(
    query &&
      (filters.genre || filters.country || filters.month || filters.rating),
  );

  const step = narrowing ? PAGES_WHEN_NARROWING : 1;
  const wanted = Number(first(params.more));
  const steps = Number.isInteger(wanted) && wanted > 1 ? Math.min(wanted, MAX_PAGES) : 1;
  const pageCount = Math.min(steps * step, MAX_PAGES);

  const showPage = (page: number): Promise<Paged<TmdbShowSummary>> =>
    query
      ? searchShows(query, page, filters.year)
      : filtered
        ? discoverTitles("tv", genre?.id ?? null, filters.country, filters.year, filters.month, filters.rating, page)
        : trendingShows().then(asPage);
  const moviePage = (page: number): Promise<Paged<TmdbMovieSummary>> =>
    query
      ? searchMovies(query, page, filters.year)
      : filtered
        ? discoverTitles("movie", genre?.id ?? null, filters.country, filters.year, filters.month, filters.rating, page)
        : trendingMovies().then(asPage);

  // Tab totals are only meaningful for a plain name search, where both
  // kinds are fetched (and cached) to count them.
  const showTotals = Boolean(query) && !filtered;
  const [shows, movies] = await Promise.all([
    tab === "shows" || showTotals ? showPage(1) : null,
    tab === "movies" || showTotals ? moviePage(1) : null,
  ]);

  const keep: Record<string, string> = {};
  if (query) keep.q = query;
  if (tab === "movies") keep.type = "movies";

  const href = (type: string, more = 1) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (type === "movies") next.set("type", "movies");
    for (const [key, value] of Object.entries(asked)) {
      if (value) next.set(key, value);
    }
    if (more > 1) next.set("more", String(more));
    const text = next.toString();
    return text ? `/search?${text}` : "/search";
  };
  const tabs = [
    { id: "shows", label: "Shows", total: shows?.total },
    { id: "movies", label: "Movies", total: movies?.total },
  ];

  const active = (tab === "shows" ? shows : movies)!;
  const loadedPages = Math.min(pageCount, active.pages);
  const canLoadMore = loadedPages < Math.min(active.pages, MAX_PAGES);

  const month = Number(filters.month);
  const minScore = Number(filters.rating);
  const keeps = (
    item: { genre_ids?: number[]; vote_average: number },
    date: string | undefined,
  ) =>
    (!genre || (item.genre_ids ?? []).includes(genre.id)) &&
    (!minScore || item.vote_average >= minScore) &&
    (!month || Number(date?.slice(5, 7)) === month);

  let showResults: TmdbShowSummary[] = [];
  let movieResults: TmdbMovieSummary[] = [];
  if (tab === "shows") {
    showResults = await withMorePages(shows!, pageCount, showPage);
    if (narrowing) {
      showResults = showResults.filter(
        (s) =>
          keeps(s, s.first_air_date) &&
          (!filters.country || (s.origin_country ?? []).includes(filters.country)),
      );
    }
  } else {
    movieResults = await withMorePages(movies!, pageCount, moviePage);
    if (narrowing) {
      movieResults = movieResults.filter((m) => keeps(m, m.release_date));
      if (filters.country) {
        const kept: TmdbMovieSummary[] = [];
        for (let i = 0; i < movieResults.length; i += 20) {
          const batch = movieResults.slice(i, i + 20);
          const origins = await Promise.all(
            batch.map((m) => movieCountries(m.id).catch(() => [] as string[])),
          );
          batch.forEach((m, j) => {
            if (origins[j].includes(filters.country)) kept.push(m);
          });
        }
        movieResults = kept;
      }
    }
  }

  const thisYear = new Date().getFullYear() + 1;
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) =>
    String(thisYear - i),
  );
  const heading = query
    ? `Results for “${query}”`
    : filtered
      ? `Most popular · ${active.total.toLocaleString("en")} ${tab}`
      : "Trending this week";

  return (
    <>
      <div className="mb-5">
        <LibraryFilters
          path="/search"
          keep={keep}
          options={{ genres: genres.map((g) => g.name), countries, years }}
          current={filters}
          monthNeedsYear
          yearLabel={tab === "shows" ? "First aired" : "Released"}
        />
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
          {heading}
        </h2>
        <nav
          aria-label="Result type"
          className="inline-flex rounded-full border border-line bg-surface p-0.5"
        >
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={href(t.id)}
              replace
              scroll={false}
              aria-current={tab === t.id ? "true" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                tab === t.id ? "bg-ink text-bg" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
              {showTotals && t.total !== undefined
                ? ` (${t.total.toLocaleString("en")})`
                : ""}
            </Link>
          ))}
        </nav>
      </div>

      {tab === "shows" ? (
        <ShowResults shows={showResults} userId={userId} filtered={filtered} />
      ) : (
        <MovieResults movies={movieResults} userId={userId} filtered={filtered} />
      )}

      {canLoadMore && (
        <div className="mt-8 text-center">
          <ShowMoreButton href={href(tab, Math.floor(loadedPages / step) + 1)} />
        </div>
      )}
      {!canLoadMore && active.pages > MAX_PAGES && (
        <p className="mt-8 text-center text-sm text-muted">
          {query
            ? `Showing the first ${MAX_PAGES * 20} results. Add another word to narrow the search.`
            : `Showing the ${MAX_PAGES * 20} most popular. Add a filter to narrow it down.`}
        </p>
      )}
    </>
  );
}

function NoResults({ kind, filtered }: { kind: string; filtered: boolean }) {
  return (
    <p className="text-muted">
      {filtered
        ? `No ${kind} match these filters. Try removing one.`
        : `No ${kind} match that. Check the spelling or try a shorter name.`}
    </p>
  );
}

async function ShowResults({
  shows,
  userId,
  filtered,
}: {
  shows: TmdbShowSummary[];
  userId: number;
  filtered: boolean;
}) {
  if (shows.length === 0) return <NoResults kind="shows" filtered={filtered} />;
  const followed = await getFollowedShowIds(userId);
  return (
    <ShowGrid>
      {shows.map((show) => (
        <ShowCard
          key={show.id}
          href={`/show/${show.id}`}
          name={show.name}
          posterPath={show.poster_path}
          score={show.vote_average}
          votes={show.vote_count}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {show.first_air_date?.slice(0, 4) ?? ""}
            </span>
            <AddShowButton showId={show.id} inLibrary={followed.has(show.id)} />
          </div>
        </ShowCard>
      ))}
    </ShowGrid>
  );
}

async function MovieResults({
  movies,
  userId,
  filtered,
}: {
  movies: TmdbMovieSummary[];
  userId: number;
  filtered: boolean;
}) {
  if (movies.length === 0) return <NoResults kind="movies" filtered={filtered} />;
  const statuses = await getMovieStatuses(userId);
  return (
    <ShowGrid>
      {movies.map((movie) => (
        <ShowCard
          key={movie.id}
          href={`/movie/${movie.id}`}
          name={movie.title}
          posterPath={movie.poster_path}
          score={movie.vote_average}
          votes={movie.vote_count}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {movie.release_date?.slice(0, 4) ?? ""}
            </span>
            <MovieButton
              movieId={movie.id}
              status={statuses.get(movie.id) ?? null}
            />
          </div>
        </ShowCard>
      ))}
    </ShowGrid>
  );
}
