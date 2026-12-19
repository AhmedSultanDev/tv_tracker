import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClearAlertsButton } from "@/components/ClearAlertsButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Poster } from "@/components/Poster";
import { getAlerts } from "@/lib/alerts";
import { episodeCode, formatDate } from "@/lib/dates";
import { refreshLibrary } from "@/lib/sync";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Alerts" };

export default function AlertsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Alerts</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Alerts />
      </Suspense>
    </>
  );
}

async function Alerts() {
  const userId = await getCurrentUserId();
  await refreshLibrary(userId);
  const alerts = await getAlerts(userId);

  if (alerts.length === 0) {
    return (
      <p className="rounded-2xl bg-surface px-6 py-10 text-center text-muted">
        Nothing new. When a show you&apos;re watching airs an episode, or a
        movie on your watchlist is released, it will show up here.
      </p>
    );
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {alerts.length} new since you last cleared this page
        </p>
        <ClearAlertsButton />
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {alerts.map((alert) => {
          const href =
            alert.kind === "movie"
              ? `/movie/${alert.movieId}`
              : `/show/${alert.showId}/episode/${alert.season}/${alert.number}`;
          return (
            <li
              key={`${alert.kind}-${href}`}
              className="flex items-center gap-3 px-4 py-2.5"
            >
              <Link href={href} className="w-9 shrink-0" aria-hidden tabIndex={-1}>
                <Poster
                  path={alert.posterPath}
                  name={alert.title}
                  sizes="36px"
                  className="rounded-md"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={href} className="block truncate font-medium hover:underline">
                  {alert.title}
                </Link>
                <p className="truncate text-sm text-muted">
                  {alert.kind === "movie"
                    ? "Movie released"
                    : `${episodeCode(alert.season, alert.number)}${
                        alert.episodeName ? ` · ${alert.episodeName}` : ""
                      }`}
                </p>
              </div>
              <span className="shrink-0 text-xs text-muted">
                {formatDate(alert.date)}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
