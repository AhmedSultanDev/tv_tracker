import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddShowButton } from "@/components/AddShowButton";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SearchBox, SearchBoxFallback } from "@/components/SearchBox";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { getFollowedShowIds } from "@/lib/library";
import { getMovieStatuses } from "@/lib/movies";
import {
  searchMovies,
  searchShows,
  trendingMovies,
  trendingShows,
} from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Search" };

type SearchParams = Promise<{
  q?: string | string[];
  type?: string | string[];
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

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 100);
  const tab = first(params.type) === "movies" ? "movies" : "shows";

  // Both lists are fetched (and cached) so each tab can show its count.
  const [shows, movies, userId] = await Promise.all([
    query ? searchShows(query) : trendingShows(),
    query ? searchMovies(query) : trendingMovies(),
    getCurrentUserId(),
  ]);

  const tabs = [
    { id: "shows", label: "Shows", count: shows.length },
    { id: "movies", label: "Movies", count: movies.length },
  ];
  const tabHref = (id: string) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (id === "movies") next.set("type", "movies");
    const text = next.toString();
    return text ? `/search?${text}` : "/search";
  };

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
              href={tabHref(t.id)}
              replace
              scroll={false}
              aria-current={tab === t.id ? "true" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                tab === t.id ? "bg-ink text-bg" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
              {query ? ` (${t.count})` : ""}
            </Link>
          ))}
        </nav>
      </div>

      {tab === "shows" ? (
        <ShowResults shows={shows} userId={userId} />
      ) : (
        <MovieResults movies={movies} userId={userId} />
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
  shows: Awaited<ReturnType<typeof searchShows>>;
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
  movies: Awaited<ReturnType<typeof searchMovies>>;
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
