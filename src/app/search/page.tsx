import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddShowButton } from "@/components/AddShowButton";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SearchBox, SearchBoxFallback } from "@/components/SearchBox";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { ShowMoreButton } from "@/components/ShowMoreButton";
import { getFollowedShowIds } from "@/lib/library";
import { getMovieStatuses } from "@/lib/movies";
import {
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

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 100);
  const tab = first(params.type) === "movies" ? "movies" : "shows";
  const wanted = Number(first(params.more));
  const pageCount =
    Number.isInteger(wanted) && wanted > 1 ? Math.min(wanted, MAX_PAGES) : 1;

  // The first page of both kinds is fetched (and cached) so each tab can
  // show its total.
  const [shows, movies, userId] = await Promise.all([
    query ? searchShows(query) : trendingShows().then(asPage),
    query ? searchMovies(query) : trendingMovies().then(asPage),
    getCurrentUserId(),
  ]);

  const href = (type: string, more = 1) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (type === "movies") next.set("type", "movies");
    if (more > 1) next.set("more", String(more));
    const text = next.toString();
    return text ? `/search?${text}` : "/search";
  };
  const tabs = [
    { id: "shows", label: "Shows", total: shows.total },
    { id: "movies", label: "Movies", total: movies.total },
  ];

  const active = tab === "shows" ? shows : movies;
  const loadedPages = Math.min(pageCount, active.pages);
  const canLoadMore = loadedPages < Math.min(active.pages, MAX_PAGES);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
          {query ? `Results for “${query}”` : "Trending this week"}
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
              {query ? ` (${t.total.toLocaleString("en")})` : ""}
            </Link>
          ))}
        </nav>
      </div>

      {tab === "shows" ? (
        <ShowResults
          shows={await withMorePages(shows, pageCount, (p) => searchShows(query, p))}
          userId={userId}
        />
      ) : (
        <MovieResults
          movies={await withMorePages(movies, pageCount, (p) => searchMovies(query, p))}
          userId={userId}
        />
      )}

      {canLoadMore && (
        <div className="mt-8 text-center">
          <ShowMoreButton href={href(tab, loadedPages + 1)} />
        </div>
      )}
      {query && !canLoadMore && active.pages > MAX_PAGES && (
        <p className="mt-8 text-center text-sm text-muted">
          Showing the first {MAX_PAGES * 20} results. Add another word to narrow
          the search.
        </p>
      )}
    </>
  );
}

function NoResults({ kind }: { kind: string }) {
  return (
    <p className="text-muted">
      No {kind} match that. Check the spelling or try a shorter name.
    </p>
  );
}

async function ShowResults({
  shows,
  userId,
}: {
  shows: TmdbShowSummary[];
  userId: number;
}) {
  if (shows.length === 0) return <NoResults kind="shows" />;
  const followed = await getFollowedShowIds(userId);
  return (
    <ShowGrid>
      {shows.map((show) => (
        <ShowCard
          key={show.id}
          href={`/show/${show.id}`}
          name={show.name}
          posterPath={show.poster_path}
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
}: {
  movies: TmdbMovieSummary[];
  userId: number;
}) {
  if (movies.length === 0) return <NoResults kind="movies" />;
  const statuses = await getMovieStatuses(userId);
  return (
    <ShowGrid>
      {movies.map((movie) => (
        <ShowCard
          key={movie.id}
          href={`/movie/${movie.id}`}
          name={movie.title}
          posterPath={movie.poster_path}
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
