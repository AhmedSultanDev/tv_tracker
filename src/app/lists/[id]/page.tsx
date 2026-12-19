import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListControls, RemoveFromList } from "@/components/ListControls";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ShowCard, ShowGrid } from "@/components/ShowCard";
import { getFavourites, getList, type ListEntry } from "@/lib/lists";
import { getCurrentUserId } from "@/lib/user";

type Params = Promise<{ id: string }>;

export default function ListPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <List params={params} />
    </Suspense>
  );
}

async function List({ params }: { params: Params }) {
  const { id } = await params;
  const userId = await getCurrentUserId();

  let name: string;
  let entries: ListEntry[];
  let listId: number | null = null;
  if (id === "favourites") {
    name = "Favourites";
    entries = await getFavourites(userId);
  } else {
    if (!/^\d{1,9}$/.test(id)) notFound();
    const list = await getList(userId, Number(id));
    if (!list) notFound();
    name = list.name;
    entries = list.entries;
    listId = list.id;
  }

  return (
    <>
      <title>{`${name} · Ahmed Show Tracker`}</title>
      <p className="mb-3 text-sm">
        <Link href="/lists" className="text-muted hover:text-ink hover:underline">
          ← Lists
        </Link>
      </p>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
        {listId !== null && <ListControls listId={listId} name={name} />}
      </div>

      {entries.length === 0 ? (
        <p className="text-muted">
          {listId === null
            ? "No favourites yet. Use the Favourite button on a show or movie page."
            : "This list is empty. Use “Add to list” on a show or movie page."}
        </p>
      ) : (
        <ShowGrid>
          {entries.map((entry) => (
            <ShowCard
              key={`${entry.kind}-${entry.id}`}
              href={`/${entry.kind}/${entry.id}`}
              name={entry.title}
              posterPath={entry.posterPath}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  {entry.kind === "show" ? "Show" : "Movie"}
                  {entry.year ? ` · ${entry.year}` : ""}
                </span>
                {listId !== null && (
                  <RemoveFromList listId={listId} kind={entry.kind} id={entry.id} />
                )}
              </div>
            </ShowCard>
          ))}
        </ShowGrid>
      )}
    </>
  );
}
