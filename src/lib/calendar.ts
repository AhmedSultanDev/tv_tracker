import { db } from "@/lib/db";
import { addDays, today } from "@/lib/dates";

export type CalendarItem =
  | {
      kind: "episodes";
      showId: number;
      title: string;
      posterPath: string | null;
      season: number;
      /** Episode numbers airing that day, in order. */
      numbers: number[];
      /** Name of the episode when only one airs. */
      episodeName: string;
      allWatched: boolean;
    }
  | {
      kind: "movie";
      movieId: number;
      title: string;
      posterPath: string | null;
    };

export type CalendarDay = { date: string; items: CalendarItem[] };

/**
 * Episodes of the shows the user follows and releases of movies on their
 * watchlist, from a week ago onwards, grouped by day.
 */
export async function getCalendar(
  userId: number,
): Promise<{ now: string; days: CalendarDay[] }> {
  const now = today();
  const from = addDays(now, -7);

  const [episodes, movies] = await Promise.all([
    db.episode.findMany({
      where: {
        airDate: { gte: from },
        show: { users: { some: { userId, status: { not: "STOPPED" } } } },
        // Specials only for shows where the user chose to include them.
        OR: [
          { season: { gt: 0 } },
          { show: { users: { some: { userId, includeSpecials: true } } } },
        ],
      },
      include: {
        show: { select: { name: true, posterPath: true } },
        watched: { where: { userId }, select: { episodeId: true } },
      },
      orderBy: [{ airDate: "asc" }, { season: "asc" }, { number: "asc" }],
    }),
    db.userMovie.findMany({
      where: {
        userId,
        status: "WATCHLIST",
        movie: { releaseDate: { gte: from } },
      },
      include: { movie: true },
    }),
  ]);

  const days = new Map<string, CalendarItem[]>();
  const itemsFor = (date: string) => {
    let items = days.get(date);
    if (!items) days.set(date, (items = []));
    return items;
  };

  for (const ep of episodes) {
    const items = itemsFor(ep.airDate!);
    const watched = ep.watched.length > 0;
    // Several episodes of one season dropping together become one line.
    const group = items.find(
      (i) =>
        i.kind === "episodes" && i.showId === ep.showId && i.season === ep.season,
    );
    if (group && group.kind === "episodes") {
      group.numbers.push(ep.number);
      group.allWatched &&= watched;
    } else {
      items.push({
        kind: "episodes",
        showId: ep.showId,
        title: ep.show.name,
        posterPath: ep.show.posterPath,
        season: ep.season,
        numbers: [ep.number],
        episodeName: ep.name,
        allWatched: watched,
      });
    }
  }
  for (const m of movies) {
    itemsFor(m.movie.releaseDate!).push({
      kind: "movie",
      movieId: m.movieId,
      title: m.movie.title,
      posterPath: m.movie.posterPath,
    });
  }

  return {
    now,
    days: [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({ date, items })),
  };
}
