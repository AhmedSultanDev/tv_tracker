"use client";

import { useState, useTransition } from "react";
import { setMovieStatus } from "@/app/actions";
import { MOVIE_STATUS_LABELS, type MovieStatus } from "@/lib/statuses";

/**
 * Compact button for movie cards. A movie outside the library gets "Add"
 * (to the watchlist); one on the watchlist gets "Watched"; a watched one
 * just shows its state.
 */
export function MovieButton({
  movieId,
  status,
  /** On the watchlist page the state is obvious, so offer the next step. */
  offerWatched = false,
}: {
  movieId: number;
  status: MovieStatus | null;
  offerWatched?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const target: MovieStatus | null =
    status === null ? "WATCHLIST" : status === "WATCHLIST" && offerWatched ? "WATCHED" : null;

  if (target === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m3 8.5 3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {MOVIE_STATUS_LABELS[status!]}
      </span>
    );
  }

  const label = target === "WATCHLIST" ? "Add" : "Watched";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setFailed(false);
        startTransition(async () => {
          try {
            await setMovieStatus(movieId, target);
          } catch {
            setFailed(true);
          }
        });
      }}
      className={`rounded-full px-3 py-1 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 ${
        target === "WATCHLIST"
          ? "bg-accent text-accent-ink"
          : "border border-accent text-accent"
      }`}
    >
      {pending ? "Saving…" : failed ? "Failed. Retry" : label}
    </button>
  );
}
