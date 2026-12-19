import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Poster } from "@/components/Poster";
import { WatchNextButton } from "@/components/WatchNextButton";
import { daysUntil, episodeCode, formatDate, today } from "@/lib/dates";
import { getLibrary } from "@/lib/library";
import { refreshLibrary } from "@/lib/sync";
import { getCurrentUserId } from "@/lib/user";

export default function HomePage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Up next</h1>
      <Suspense fallback={<PageSkeleton />}>
        <UpNext />
      </Suspense>
    </>
  );
}

function inDays(days: number) {
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

async function UpNext() {
  const userId = await getCurrentUserId();
  await refreshLibrary(userId);
  const library = await getLibrary(userId);
  const watching = library.filter((s) => s.status === "WATCHING");

  if (library.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
        <p className="text-lg font-medium">No shows yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          Add the shows you watch and the next episode of each one will be
          waiting here.
        </p>
        <Link
          href="/search"
          className="mt-5 inline-block rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90"
        >
          Find a show
        </Link>
      </div>
    );
  }

  const activity = (s: (typeof watching)[number]) =>
    (s.lastWatchedAt ?? s.addedAt).getTime();
  const ready = watching
    .filter((s) => s.next)
    .sort((a, b) => activity(b) - activity(a));
  const now = today();
  const comingUp = watching
    .filter((s) => !s.next && s.upcoming)
    .sort((a, b) => a.upcoming!.airDate!.localeCompare(b.upcoming!.airDate!));

  return (
    <div className="space-y-10">
      {ready.length === 0 ? (
        <p className="rounded-2xl bg-surface px-6 py-10 text-center text-muted">
          You&apos;re all caught up. Nothing left to watch right now.
        </p>
      ) : (
        <ul className="space-y-3">
          {ready.map((s) => {
            const next = s.next!;
            const left = s.aired - s.watched;
            const code = episodeCode(next.season, next.number);
            return (
              <li
                key={s.showId}
                className="flex items-center gap-4 rounded-xl border border-line bg-surface p-3"
              >
                <Link href={`/show/${s.showId}`} className="w-14 shrink-0" aria-hidden tabIndex={-1}>
                  <Poster path={s.posterPath} name={s.name} sizes="56px" />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/show/${s.showId}`}
                    className="block truncate font-semibold hover:underline"
                  >
                    {s.name}
                  </Link>
                  <p className="truncate text-sm">
                    <span className="font-mono text-xs text-accent">{code}</span>{" "}
                    {next.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {left === 1 ? "Last one to catch up" : `${left} episodes left`}
                  </p>
                </div>
                <WatchNextButton
                  episodeId={next.id}
                  label={`Mark ${s.name} ${code} watched`}
                />
              </li>
            );
          })}
        </ul>
      )}

      {comingUp.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
            Coming up
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {comingUp.map((s) => {
              const ep = s.upcoming!;
              return (
                <li key={s.showId} className="flex items-baseline justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/show/${s.showId}`} className="font-medium hover:underline">
                      {s.name}
                    </Link>{" "}
                    <span className="font-mono text-xs text-muted">
                      {episodeCode(ep.season, ep.number)}
                    </span>
                  </div>
                  <p className="shrink-0 text-sm text-muted">
                    {formatDate(ep.airDate)} · {inDays(daysUntil(ep.airDate!, now))}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
