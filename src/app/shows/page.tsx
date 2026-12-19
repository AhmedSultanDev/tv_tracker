import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ProgressBar } from "@/components/ProgressBar";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { getLibrary, type LibraryShow } from "@/lib/library";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Shows" };

export default function ShowsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Shows</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Library />
      </Suspense>
    </>
  );
}

async function Library() {
  const userId = await getCurrentUserId();
  const library = (await getLibrary(userId)).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  if (library.length === 0) {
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
      {groups
        .filter((g) => g.shows.length > 0)
        .map((g) => (
          <section key={g.title}>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
              {g.title}{" "}
              <span className="font-normal">({g.shows.length})</span>
            </h2>
            <ShowGrid>
              {g.shows.map((s) => (
                <ShowCard
                  key={s.showId}
                  href={`/show/${s.showId}`}
                  name={s.name}
                  posterPath={s.posterPath}
                >
                  <ProgressBar watched={s.watched} total={s.aired} />
                  <p className="text-xs text-muted">
                    {s.watched} / {s.aired} episodes
                  </p>
                </ShowCard>
              ))}
            </ShowGrid>
          </section>
        ))}
    </div>
  );
}
