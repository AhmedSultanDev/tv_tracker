"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import {
  markWatchedUpTo,
  setEpisodeWatched,
  setSeasonWatched,
} from "@/app/actions";
import { formatDate } from "@/lib/dates";
import type { ShowPageEpisode } from "@/lib/library";

type Season = { season: number; episodes: ShowPageEpisode[] };
type Change = { ids: number[]; watched: boolean };

function Tick() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
      <path d="m3 8.5 3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SeasonList({
  showId,
  seasons,
}: {
  showId: number;
  seasons: Season[];
}) {
  const saved = useMemo(
    () =>
      new Set(
        seasons.flatMap((s) =>
          s.episodes.filter((e) => e.watched).map((e) => e.id),
        ),
      ),
    [seasons],
  );
  // Ticks appear instantly and settle to the saved state when the server answers.
  const [watched, applyChange] = useOptimistic(
    saved,
    (state, change: Change) => {
      const next = new Set(state);
      for (const id of change.ids) {
        if (change.watched) next.add(id);
        else next.delete(id);
      }
      return next;
    },
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const airedInOrder = seasons.flatMap((s) => s.episodes.filter((e) => e.aired));
  const nextUp = airedInOrder.find((e) => !watched.has(e.id)) ?? null;

  // Open the season the user is in the middle of (or the first one).
  const [open, setOpen] = useState(
    () => new Set([nextUp?.season ?? seasons[0]?.season]),
  );

  function run(change: Change, action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      applyChange(change);
      try {
        await action();
      } catch {
        setError("That change was not saved. Try again.");
      }
    });
  }

  if (seasons.length === 0) {
    return <p className="text-muted">No episodes have been announced yet.</p>;
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="rounded-lg bg-accent-soft px-4 py-2 text-sm">
          {error}
        </p>
      )}
      {seasons.map(({ season, episodes }) => {
        const aired = episodes.filter((e) => e.aired);
        const done = aired.filter((e) => watched.has(e.id)).length;
        const complete = aired.length > 0 && done === aired.length;
        return (
          <details
            key={season}
            open={open.has(season)}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open;
              setOpen((prev) => {
                if (prev.has(season) === isOpen) return prev;
                const next = new Set(prev);
                if (isOpen) next.add(season);
                else next.delete(season);
                return next;
              });
            }}
            className="group overflow-hidden rounded-xl border border-line bg-surface"
          >
            <summary className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-line/30">
              <span className="font-semibold">Season {season}</span>
              <span className="flex items-center gap-3 text-sm text-muted">
                <span className={complete ? "font-medium text-accent" : ""}>
                  {done} / {aired.length}
                </span>
                <svg viewBox="0 0 16 16" className="size-4 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </summary>

            <div className="border-t border-line">
              {aired.length > 0 && (
                <div className="flex justify-end px-4 py-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(
                        { ids: aired.map((e) => e.id), watched: !complete },
                        () => setSeasonWatched(showId, season, !complete),
                      )
                    }
                    className="text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline disabled:opacity-60"
                  >
                    {complete ? "Clear this season" : "Mark season watched"}
                  </button>
                </div>
              )}
              <ul className="divide-y divide-line">
                {episodes.map((ep) => {
                  const isWatched = watched.has(ep.id);
                  const title = ep.name || `Episode ${ep.number}`;
                  // Offer "up to here" only when it would tick more than this one episode.
                  const canCatchUp =
                    ep.aired && !isWatched && nextUp !== null && nextUp.id !== ep.id;
                  return (
                    <li key={ep.id} className="flex items-center gap-3 px-4 py-2.5">
                      <button
                        type="button"
                        aria-pressed={isWatched}
                        aria-label={`${title}, watched`}
                        disabled={!ep.aired}
                        onClick={() =>
                          run({ ids: [ep.id], watched: !isWatched }, () =>
                            setEpisodeWatched(ep.id, !isWatched),
                          )
                        }
                        className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                          isWatched
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-line text-transparent hover:border-accent disabled:hover:border-line"
                        } disabled:opacity-40`}
                      >
                        <Tick />
                      </button>
                      <div className={`min-w-0 flex-1 ${ep.aired ? "" : "text-muted"}`}>
                        <p className="truncate text-sm">
                          <span className="mr-2 font-mono text-xs text-muted">
                            {String(ep.number).padStart(2, "0")}
                          </span>
                          {title}
                        </p>
                        <p className="text-xs text-muted">
                          {formatDate(ep.airDate)}
                          {ep.runtime ? ` · ${ep.runtime} min` : ""}
                        </p>
                      </div>
                      {canCatchUp && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            const index = airedInOrder.findIndex((e) => e.id === ep.id);
                            run(
                              {
                                ids: airedInOrder.slice(0, index + 1).map((e) => e.id),
                                watched: true,
                              },
                              () => markWatchedUpTo(ep.id),
                            );
                          }}
                          className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-ink hover:text-ink disabled:opacity-60"
                          aria-label={`Mark everything up to ${title} watched`}
                        >
                          Up to here
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        );
      })}
    </div>
  );
}
