import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CollapsibleGroup } from "@/components/CollapsibleGroup";
import { LibraryFilters } from "@/components/LibraryFilters";
import {
  LibrarySearch,
  LibrarySearchFallback,
} from "@/components/LibrarySearch";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ProgressBar } from "@/components/ProgressBar";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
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
import { getLibrary, type LibraryShow } from "@/lib/library";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Shows" };

export default function ShowsPage({
  searchParams,
}: {
  searchParams: FilterParams;
}) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Shows</h1>
      <Suspense fallback={<LibrarySearchFallback placeholder="Search your shows" />}>
        <LibrarySearch path="/shows" placeholder="Search your shows" />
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
  const everything = (await getLibrary(userId)).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const dated = everything.map((s) => ({ ...s, date: s.firstAirDate }));
  // Sorting happens before grouping, so each group keeps the chosen order.
  const library = sortItems(
    searchTitles(applyFilters(dated, filters), query, (s) => s.name),
    sort,
    (s) => s.name,
    (s) => s.lastWatchedAt,
  );

  if (everything.length === 0) {
    return (
      <p className="text-muted">
        Nothing here yet.{" "}
        <Link href="/search" className="font-medium text-accent hover:underline">
          Find a show to add
        </Link>
        .
      </p>
    );
  }

  const watching = library.filter((s) => s.status === "WATCHING");
  const groups: { title: string; shows: LibraryShow[] }[] = [
    { title: "Watching", shows: watching.filter((s) => s.next) },
    { title: "Up to date", shows: watching.filter((s) => !s.next && !s.ended) },
    { title: "Finished", shows: watching.filter((s) => !s.next && s.ended) },
    { title: "For later", shows: library.filter((s) => s.status === "FOR_LATER") },
    { title: "Stopped", shows: library.filter((s) => s.status === "STOPPED") },
  ];

  return (
    <div className="space-y-10">
      <LibraryFilters
        path="/shows"
        options={filterOptions(dated)}
        current={filters}
        sort={{
          current: sort,
          options: [
            { value: "", label: "Title A to Z" },
            ...SORTS.filter((s) => s.value !== "name"),
          ],
        }}
        keep={query ? { q: query } : undefined}
        shown={library.length}
        total={everything.length}
        yearLabel="First aired"
      />
      {library.length === 0 && (query || hasFilters(filters)) && (
        <p className="text-muted">
          {query
            ? `None of your shows match “${query}”${hasFilters(filters) ? " with these filters" : ""}.`
            : "No shows match these filters."}
        </p>
      )}
      {groups
        .filter((g) => g.shows.length > 0)
        .map((g) => (
          <CollapsibleGroup
            key={g.title}
            id={`shows-${g.title}`}
            title={g.title}
            count={g.shows.length}
          >
            <ShowGrid>
              {g.shows.map((s) => (
                <ShowCard
                  key={s.showId}
                  href={`/show/${s.showId}`}
                  name={s.name}
                  posterPath={s.posterPath}
                  score={s.score}
                  votes={s.votes}
                >
                  <ProgressBar watched={s.watched} total={s.aired} />
                  <p className="text-xs text-muted">
                    {s.watched} / {s.aired} episodes
                  </p>
                </ShowCard>
              ))}
            </ShowGrid>
          </CollapsibleGroup>
        ))}
    </div>
  );
}
