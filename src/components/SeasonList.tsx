"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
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

  // Ticking an episode with unwatched ones before it asks what to do with those.
  const dialog = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState<{
    episode: ShowPageEpisode;
    earlier: number[];
  } | null>(null);

  function tick(ep: ShowPageEpisode) {
    const isWatched = watched.has(ep.id);
    const index = airedInOrder.findIndex((e) => e.id === ep.id);
    const earlier = isWatched
      ? []
      : airedInOrder
          .slice(0, Math.max(index, 0))
          .filter((e) => !watched.has(e.id))
          .map((e) => e.id);
    if (earlier.length === 0) {
      run({ ids: [ep.id], watched: !isWatched }, () =>
        setEpisodeWatched(ep.id, !isWatched),
      );
      return;
    }
    setAsking({ episode: ep, earlier });
    dialog.current?.showModal();
  }

  function answer(includeEarlier: boolean) {
    const current = asking;
    dialog.current?.close();
    if (!current) return;
    const { episode, earlier } = current;
    if (includeEarlier) {
      run({ ids: [...earlier, episode.id], watched: true }, () =>
        markWatchedUpTo(episode.id),
      );
    } else {
      run({ ids: [episode.id], watched: true }, () =>
        setEpisodeWatched(episode.id, true),
      );
    }
  }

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
              <span className="font-semibold">
                {season === 0 ? "Specials" : `Season ${season}`}
              </span>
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
                    {complete
                      ? season === 0
                        ? "Clear specials"
                        : "Clear this season"
                      : season === 0
                        ? "Mark specials watched"
                        : "Mark season watched"}
                  </button>
                </div>
              )}
              <ul className="divide-y divide-line">
                {episodes.map((ep) => {
                  const isWatched = watched.has(ep.id);
                  const title = ep.name || `Episode ${ep.number}`;
                  return (
                    <li key={ep.id} className="flex items-center gap-3 px-4 py-2.5">
                      <button
                        type="button"
                        aria-pressed={isWatched}
                        aria-label={`${title}, watched`}
                        disabled={!ep.aired}
                        onClick={() => tick(ep)}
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
                          <Link
                            href={`/show/${showId}/episode/${ep.season}/${ep.number}`}
                            className="hover:underline"
                          >
                            {title}
                          </Link>
                        </p>
                        <p className="text-xs text-muted">
                          {formatDate(ep.airDate)}
                          {ep.runtime ? ` · ${ep.runtime} min` : ""}
                          {ep.rating ? ` · ${"★".repeat(ep.rating)}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        );
      })}

      <dialog
        ref={dialog}
        aria-labelledby="catch-up-title"
        onClose={() => setAsking(null)}
        onClick={(event) => {
          // A click on the backdrop lands on the dialog element itself.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
      >
        {asking && (
          <div className="p-5">
            <h2 id="catch-up-title" className="text-base font-semibold">
              Mark earlier episodes too?
            </h2>
            <p className="mt-2 text-sm text-muted">
              {asking.earlier.length === 1
                ? "There is 1 unwatched episode"
                : `There are ${asking.earlier.length} unwatched episodes`}{" "}
              before{" "}
              <span className="text-ink">
                {asking.episode.season === 0
                  ? `Special ${asking.episode.number}`
                  : `S${asking.episode.season} E${asking.episode.number}`}
                {asking.episode.name ? `, ${asking.episode.name}` : ""}
              </span>
              .
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => answer(true)}
                className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:opacity-90"
              >
                Mark all {asking.earlier.length + 1} watched
              </button>
              <button
                type="button"
                onClick={() => answer(false)}
                className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-ink"
              >
                Just this episode
              </button>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="rounded-full px-4 py-2 text-sm text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
