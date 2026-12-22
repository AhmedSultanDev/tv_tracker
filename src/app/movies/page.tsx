import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CollapsibleGroup } from "@/components/CollapsibleGroup";
import { LibraryFilters } from "@/components/LibraryFilters";
import {
  LibrarySearch,
  LibrarySearchFallback,
} from "@/components/LibrarySearch";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { formatDate, today } from "@/lib/dates";
import {
  applyFilters,
  filterOptions,
  hasFilters,
  readFilters,
  readQuery,
  readSort,
  searchTitles,
  sortItems,
  SORTS,
  type FilterParams,
} from "@/lib/filters";
import { getMovieLibrary } from "@/lib/movies";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Movies" };

export default function MoviesPage({
  searchParams,
}: {
  searchParams: FilterParams;
}) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Movies</h1>
      <Suspense fallback={<LibrarySearchFallback placeholder="Search your movies" />}>
        <LibrarySearch path="/movies" placeholder="Search your movies" />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Library({ searchParams }: { searchParams: FilterParams }) {
  const params = await searchParams;
  const filters = readFilters(params);
  const query = readQuery(params);
  const sort = readSort(params);
  const userId = await getCurrentUserId();
  const everything = (await getMovieLibrary(userId)).map((m) => ({
    ...m,
    date: m.releaseDate,
  }));
  const library = sortItems(
    searchTitles(applyFilters(everything, filters), query, (m) => m.title),
    sort,
    (m) => m.title,
    (m) => m.watchedAt,
  );

  if (everything.length === 0) {
    return (
      <p className="text-muted">
        No movies yet.{" "}
        <Link
          href="/search?type=movies"
          className="font-medium text-accent hover:underline"
        >
          Find a movie to add
        </Link>
        .
      </p>
    );
  }

  const now = today();
  const watchlist = library.filter((m) => m.status === "WATCHLIST");
  const watched = library.filter((m) => m.status === "WATCHED");
  // With no order chosen: newest additions, then most recently watched.
  if (!sort) {
    watchlist.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
    watched.sort(
      (a, b) => (b.watchedAt?.getTime() ?? 0) - (a.watchedAt?.getTime() ?? 0),
    );
  }

  return (
    <div className="space-y-10">
      <LibraryFilters
        path="/movies"
        options={filterOptions(everything)}
        current={filters}
        sort={{
          current: sort,
          options: [{ value: "", label: "Recent activity" }, ...SORTS],
        }}
        keep={query ? { q: query } : undefined}
        shown={library.length}
        total={everything.length}
        yearLabel="Released"
      />
      {library.length === 0 && (query || hasFilters(filters)) && (
        <p className="text-muted">
          {query
            ? `None of your movies match “${query}”${hasFilters(filters) ? " with these filters" : ""}.`
            : "No movies match these filters."}
        </p>
      )}
      {watchlist.length > 0 && (
        <CollapsibleGroup id="movies-Watchlist" title="Watchlist" count={watchlist.length}>
          <ShowGrid>
            {watchlist.map((m) => {
              const unreleased = !m.releaseDate || m.releaseDate > now;
              return (
                <ShowCard
                  key={m.movieId}
                  href={`/movie/${m.movieId}`}
                  name={m.title}
                  posterPath={m.posterPath}
                  score={m.score}
                  votes={m.votes}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">
                      {unreleased
                        ? m.releaseDate
                          ? `Out ${formatDate(m.releaseDate)}`
                          : "Not released"
                        : m.releaseDate!.slice(0, 4)}
                    </span>
                    {!unreleased && (
                      <MovieButton
                        movieId={m.movieId}
                        status={m.status}
                        offerWatched
                      />
                    )}
                  </div>
                </ShowCard>
              );
            })}
          </ShowGrid>
        </CollapsibleGroup>
      )}

      {watched.length > 0 && (
        <CollapsibleGroup id="movies-Watched" title="Watched" count={watched.length}>
          <ShowGrid>
            {watched.map((m) => (
              <ShowCard
                key={m.movieId}
                href={`/movie/${m.movieId}`}
                name={m.title}
                posterPath={m.posterPath}
                score={m.score}
                votes={m.votes}
              >
                <span className="text-xs text-muted">
                  {m.releaseDate?.slice(0, 4) ?? ""}
                </span>
              </ShowCard>
            ))}
          </ShowGrid>
        </CollapsibleGroup>
      )}
    </div>
  );
}
