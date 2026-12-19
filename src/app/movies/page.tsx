import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LibraryFilters } from "@/components/LibraryFilters";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { formatDate, today } from "@/lib/dates";
import {
  applyFilters,
  filterOptions,
  hasFilters,
  readFilters,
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
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Movies</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Library({ searchParams }: { searchParams: FilterParams }) {
  const filters = readFilters(await searchParams);
  const userId = await getCurrentUserId();
  const everything = (await getMovieLibrary(userId)).map((m) => ({
    ...m,
    date: m.releaseDate,
  }));
  const library = applyFilters(everything, filters);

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
  const watchlist = library
    .filter((m) => m.status === "WATCHLIST")
    .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
  const watched = library
    .filter((m) => m.status === "WATCHED")
    .sort(
      (a, b) => (b.watchedAt?.getTime() ?? 0) - (a.watchedAt?.getTime() ?? 0),
    );

  return (
    <div className="space-y-10">
      <LibraryFilters
        path="/movies"
        options={filterOptions(everything)}
        current={filters}
        shown={library.length}
        total={everything.length}
        yearLabel="Released"
      />
      {library.length === 0 && hasFilters(filters) && (
        <p className="text-muted">No movies match these filters.</p>
      )}
      {watchlist.length > 0 && (
        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
            Watchlist <span className="font-normal">({watchlist.length})</span>
          </h2>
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
        </section>
      )}

      {watched.length > 0 && (
        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
            Watched <span className="font-normal">({watched.length})</span>
          </h2>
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
        </section>
      )}
    </div>
  );
}
