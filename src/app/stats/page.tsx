import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { BarList, MonthChart, StatTile } from "@/components/charts";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDuration } from "@/lib/dates";
import { getLibrary } from "@/lib/library";
import { getStats } from "@/lib/stats";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Stats" };

export default function StatsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Stats</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Stats />
      </Suspense>
    </>
  );
}

function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function inWords(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  return [
    days > 0 ? part(days, "day") : null,
    hours > 0 ? part(hours, "hour") : null,
    part(mins, "minute"),
  ]
    .filter(Boolean)
    .join(" ");
}

async function Stats() {
  const userId = await getCurrentUserId();
  const [stats, library] = await Promise.all([
    getStats(userId),
    getLibrary(userId),
  ]);
  const total = stats.episodeMinutes + stats.movieMinutes;
  const leftByShow = library
    .filter((s) => s.status === "WATCHING" && s.minutesLeft > 0)
    .sort((a, b) => b.minutesLeft - a.minutesLeft);
  const minutesLeft = leftByShow.reduce((n, s) => n + s.minutesLeft, 0);

  if (stats.episodes === 0 && stats.movies === 0) {
    return (
      <p className="rounded-2xl bg-surface px-6 py-10 text-center text-muted">
        No stats yet. They build up as you mark episodes and movies watched.{" "}
        <Link href="/search" className="font-medium text-accent hover:underline">
          Find something to add
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Time watched"
          value={formatDuration(total)}
          detail={
            stats.rewatches > 0
              ? `${inWords(total)}, including ${stats.rewatches} rewatch${stats.rewatches === 1 ? "" : "es"}`
              : inWords(total)
          }
        />
        <StatTile
          label="Episodes"
          value={stats.episodes.toLocaleString("en")}
          detail={`${formatDuration(stats.episodeMinutes)} across ${stats.shows} show${stats.shows === 1 ? "" : "s"}`}
        />
        <StatTile
          label="Movies"
          value={stats.movies.toLocaleString("en")}
          detail={formatDuration(stats.movieMinutes)}
        />
        <StatTile
          label="Left to watch"
          value={formatDuration(minutesLeft)}
          detail={
            leftByShow.length > 0
              ? `Aired episodes of ${leftByShow.length} show${leftByShow.length === 1 ? "" : "s"} you're watching`
              : "You're all caught up"
          }
        />
      </div>

      <Panel
        title="Time logged per month"
        note="By watch date. Set the date on an episode or movie page if you saw it earlier than you ticked it. Rewatches are not dated, so they are left out here."
      >
        <MonthChart months={stats.byMonth} />
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {stats.byShow.length > 0 && (
          <Panel title="Most-watched shows">
            <BarList rows={stats.byShow} />
          </Panel>
        )}
        {leftByShow.length > 0 && (
          <Panel
            title="Time left to catch up"
            note="Aired episodes you haven't watched, for shows marked Watching."
          >
            <BarList
              rows={leftByShow.slice(0, 8).map((s) => ({
                label: s.name,
                href: `/show/${s.showId}`,
                value: s.minutesLeft,
              }))}
            />
          </Panel>
        )}
        {stats.byGenre.length > 0 && (
          <Panel
            title="Top genres"
            note="Shows and movies together. A title counts toward each of its genres."
          >
            <BarList rows={stats.byGenre} />
          </Panel>
        )}
        {stats.byNetwork.length > 0 && (
          <Panel title="Top networks" note="Shows only, by their original network.">
            <BarList rows={stats.byNetwork} />
          </Panel>
        )}
        {stats.rated > 0 && (
          <Panel
            title="Your ratings"
            note={`${stats.rated} rated so far, episodes and movies together.`}
          >
            <BarList rows={stats.ratings} format={(n) => String(n)} />
          </Panel>
        )}
      </div>
    </div>
  );
}
