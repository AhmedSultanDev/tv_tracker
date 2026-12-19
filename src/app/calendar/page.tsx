import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Poster } from "@/components/Poster";
import { getCalendar, type CalendarDay, type CalendarItem } from "@/lib/calendar";
import { daysUntil, formatDay } from "@/lib/dates";
import { refreshLibrary } from "@/lib/sync";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Calendar</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Calendar />
      </Suspense>
    </>
  );
}

function relative(days: number) {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

const pad = (n: number) => String(n).padStart(2, "0");

function Item({ item, past }: { item: CalendarItem; past: boolean }) {
  const href =
    item.kind === "movie" ? `/movie/${item.movieId}` : `/show/${item.showId}`;
  let detail: string;
  let note: string | null = null;
  if (item.kind === "movie") {
    detail = "Movie release";
  } else if (item.numbers.length === 1) {
    detail = `S${pad(item.season)}E${pad(item.numbers[0])}${
      item.episodeName ? ` · ${item.episodeName}` : ""
    }`;
  } else {
    detail = `S${pad(item.season)} E${pad(item.numbers[0])}–E${pad(
      item.numbers[item.numbers.length - 1],
    )} · ${item.numbers.length} episodes`;
  }
  if (item.kind === "episodes" && past) {
    note = item.allWatched ? "Watched" : "Not watched yet";
  }

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <Link href={href} className="w-9 shrink-0" aria-hidden tabIndex={-1}>
        <Poster path={item.posterPath} name={item.title} sizes="36px" className="rounded-md" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={href} className="block truncate font-medium hover:underline">
          {item.title}
        </Link>
        <p className="truncate text-sm text-muted">{detail}</p>
      </div>
      {note && (
        <span
          className={`shrink-0 text-xs ${
            item.kind === "episodes" && item.allWatched
              ? "text-muted"
              : "font-medium text-accent"
          }`}
        >
          {note}
        </span>
      )}
    </li>
  );
}

function Days({ days, now }: { days: CalendarDay[]; now: string }) {
  return (
    <div className="space-y-5">
      {days.map((day) => {
        const offset = daysUntil(day.date, now);
        return (
          <section key={day.date}>
            <h3 className="mb-2 flex items-baseline justify-between gap-3">
              <span className={`font-semibold ${offset === 0 ? "text-accent" : ""}`}>
                {formatDay(day.date)}
              </span>
              <span className="text-sm text-muted">{relative(offset)}</span>
            </h3>
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {day.items.map((item, i) => (
                <Item key={i} item={item} past={offset <= 0} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

async function Calendar() {
  const userId = await getCurrentUserId();
  await refreshLibrary(userId);
  const { now, days } = await getCalendar(userId);

  const upcoming = days.filter((d) => d.date >= now);
  const recent = days.filter((d) => d.date < now).reverse();

  if (days.length === 0) {
    return (
      <p className="rounded-2xl bg-surface px-6 py-10 text-center text-muted">
        Nothing scheduled. New episodes of your shows and releases of movies on
        your watchlist will appear here once they have a date.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
          Coming up
        </h2>
        {upcoming.length > 0 ? (
          <Days days={upcoming} now={now} />
        ) : (
          <p className="text-muted">Nothing with a date yet.</p>
        )}
      </section>
      {recent.length > 0 && (
        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">
            Past week
          </h2>
          <Days days={recent} now={now} />
        </section>
      )}
    </div>
  );
}
