import { db } from "@/lib/db";

export type ListEntry = {
  kind: "show" | "movie";
  id: number;
  title: string;
  posterPath: string | null;
  year: string;
};

export type ListSummary = {
  id: number;
  name: string;
  count: number;
  /** Posters of the first few items, for the list tile. */
  posters: (string | null)[];
};

export async function getLists(userId: number): Promise<ListSummary[]> {
  const lists = await db.list.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { items: true } },
      items: {
        take: 4,
        orderBy: { addedAt: "desc" },
        include: {
          show: { select: { posterPath: true } },
          movie: { select: { posterPath: true } },
        },
      },
    },
  });
  return lists.map((l) => ({
    id: l.id,
    name: l.name,
    count: l._count.items,
    posters: l.items.map((i) => i.show?.posterPath ?? i.movie?.posterPath ?? null),
  }));
}

/** A list with its items, newest first. Null if it is not the user's. */
export async function getList(userId: number, listId: number) {
  const list = await db.list.findFirst({
    where: { id: listId, userId },
    include: {
      items: {
        orderBy: { addedAt: "desc" },
        include: { show: true, movie: true },
      },
    },
  });
  if (!list) return null;
  const entries: ListEntry[] = [];
  for (const item of list.items) {
    if (item.show) {
      entries.push({
        kind: "show",
        id: item.show.id,
        title: item.show.name,
        posterPath: item.show.posterPath,
        year: item.show.firstAirDate?.slice(0, 4) ?? "",
      });
    } else if (item.movie) {
      entries.push({
        kind: "movie",
        id: item.movie.id,
        title: item.movie.title,
        posterPath: item.movie.posterPath,
        year: item.movie.releaseDate?.slice(0, 4) ?? "",
      });
    }
  }
  return { id: list.id, name: list.name, entries };
}

/** Favourite shows and movies, as one list. */
export async function getFavourites(userId: number): Promise<ListEntry[]> {
  const [shows, movies] = await Promise.all([
    db.userShow.findMany({
      where: { userId, favorite: true },
      include: { show: true },
    }),
    db.userMovie.findMany({
      where: { userId, favorite: true },
      include: { movie: true },
    }),
  ]);
  const entries: ListEntry[] = [
    ...shows.map((s) => ({
      kind: "show" as const,
      id: s.showId,
      title: s.show.name,
      posterPath: s.show.posterPath,
      year: s.show.firstAirDate?.slice(0, 4) ?? "",
    })),
    ...movies.map((m) => ({
      kind: "movie" as const,
      id: m.movieId,
      title: m.movie.title,
      posterPath: m.movie.posterPath,
      year: m.movie.releaseDate?.slice(0, 4) ?? "",
    })),
  ];
  return entries.sort((a, b) => a.title.localeCompare(b.title));
}

/** Every list of the user, flagged with whether it holds the given title. */
export async function getListMembership(
  userId: number,
  kind: "show" | "movie",
  id: number,
): Promise<{ id: number; name: string; has: boolean }[]> {
  const lists = await db.list.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      items: {
        where: kind === "show" ? { showId: id } : { movieId: id },
        select: { id: true },
      },
    },
  });
  return lists.map((l) => ({ id: l.id, name: l.name, has: l.items.length > 0 }));
}
