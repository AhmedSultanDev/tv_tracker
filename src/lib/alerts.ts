import { db } from "@/lib/db";
import { localDate, today } from "@/lib/dates";

export type Alert =
  | {
      kind: "episode";
      showId: number;
      title: string;
      posterPath: string | null;
      season: number;
      number: number;
      episodeName: string;
      date: string;
    }
  | {
      kind: "movie";
      movieId: number;
      title: string;
      posterPath: string | null;
      date: string;
    };

/**
 * What became available since the user last cleared their alerts: unwatched
 * episodes of shows they are watching, and watchlist movies now released.
 * Newest first.
 */
export async function getAlerts(userId: number): Promise<Alert[]> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { alertsSeenAt: true },
  });
  const after = localDate(user.alertsSeenAt);
  const now = today();
  if (after >= now) return [];

  const [episodes, movies] = await Promise.all([
    db.episode.findMany({
      where: {
        airDate: { gt: after, lte: now },
        watched: { none: { userId } },
        show: { users: { some: { userId, status: "WATCHING" } } },
        OR: [
          { season: { gt: 0 } },
          { show: { users: { some: { userId, includeSpecials: true } } } },
        ],
      },
      include: { show: { select: { name: true, posterPath: true } } },
    }),
    db.userMovie.findMany({
      where: {
        userId,
        status: "WATCHLIST",
        movie: { releaseDate: { gt: after, lte: now } },
      },
      include: { movie: true },
    }),
  ]);

  const alerts: Alert[] = [
    ...episodes.map((ep) => ({
      kind: "episode" as const,
      showId: ep.showId,
      title: ep.show.name,
      posterPath: ep.show.posterPath,
      season: ep.season,
      number: ep.number,
      episodeName: ep.name,
      date: ep.airDate!,
    })),
    ...movies.map((m) => ({
      kind: "movie" as const,
      movieId: m.movieId,
      title: m.movie.title,
      posterPath: m.movie.posterPath,
      date: m.movie.releaseDate!,
    })),
  ];
  return alerts.sort((a, b) => b.date.localeCompare(a.date));
}
