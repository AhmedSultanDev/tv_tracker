import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewListForm } from "@/components/ListControls";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Poster } from "@/components/Poster";
import { getFavourites, getLists } from "@/lib/lists";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Lists" };

export default function ListsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Lists</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Lists />
      </Suspense>
    </>
  );
}

function Tile({
  href,
  name,
  count,
  posters,
}: {
  href: string;
  name: string;
  count: number;
  posters: (string | null)[];
}) {
  return (
    <li>
      <Link
        href={href}
        className="block rounded-xl border border-line bg-surface p-3 transition-colors hover:border-muted"
      >
        <div className="mb-3 grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) =>
            i < posters.length ? (
              <Poster key={i} path={posters[i]} name="" sizes="80px" className="rounded-md" />
            ) : (
              <div key={i} className="aspect-[2/3] rounded-md bg-line/50" />
            ),
          )}
        </div>
        <p className="truncate font-semibold">{name}</p>
        <p className="text-xs text-muted">
          {count} {count === 1 ? "title" : "titles"}
        </p>
      </Link>
    </li>
  );
}

async function Lists() {
  const userId = await getCurrentUserId();
  const [favourites, lists] = await Promise.all([
    getFavourites(userId),
    getLists(userId),
  ]);

  return (
    <div className="space-y-8">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Tile
          href="/lists/favourites"
          name="Favourites"
          count={favourites.length}
          posters={favourites.slice(0, 4).map((f) => f.posterPath)}
        />
        {lists.map((list) => (
          <Tile
            key={list.id}
            href={`/lists/${list.id}`}
            name={list.name}
            count={list.count}
            posters={list.posters}
          />
        ))}
      </ul>
      <NewListForm />
      <p className="text-sm text-muted">
        Add titles from any show or movie page with “Add to list” or
        “Favourite”.
      </p>
    </div>
  );
}
