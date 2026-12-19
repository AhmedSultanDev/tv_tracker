"use client";

import {
  setEpisodeWatchCount,
  setEpisodeWatchDate,
  setMovieWatchCount,
  setMovieWatchDate,
} from "@/app/actions";
import { useAction } from "@/components/useAction";

/** Edit when something was watched and how many times. */
export function WatchLog({
  kind,
  id,
  date,
  count,
  today,
}: {
  kind: "episode" | "movie";
  id: number;
  /** Watch date as YYYY-MM-DD. */
  date: string;
  count: number;
  /** Latest date allowed, YYYY-MM-DD. */
  today: string;
}) {
  const { pending, error, run } = useAction();
  const setDate = kind === "episode" ? setEpisodeWatchDate : setMovieWatchDate;
  const setCount = kind === "episode" ? setEpisodeWatchCount : setMovieWatchCount;
  const step =
    "grid size-7 place-items-center rounded-full border border-line text-base leading-none hover:border-muted disabled:opacity-40";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-muted">Watched on</span>
          <input
            type="date"
            // Remount when the saved date changes so the field shows it.
            key={date}
            defaultValue={date}
            max={today}
            disabled={pending}
            onChange={(event) => {
              const value = event.target.value;
              if (value && value !== date && value <= today) {
                run(() => setDate(id, value));
              }
            }}
            className="rounded-md border border-line bg-surface px-2 py-1"
          />
        </label>
        <div className="flex items-center gap-2">
          <span className="text-muted">Times watched</span>
          <button
            type="button"
            aria-label="One fewer"
            disabled={pending || count <= 1}
            onClick={() => run(() => setCount(id, count - 1))}
            className={step}
          >
            −
          </button>
          <span className="min-w-5 text-center font-medium tabular-nums">{count}</span>
          <button
            type="button"
            aria-label="One more"
            disabled={pending || count >= 999}
            onClick={() => run(() => setCount(id, count + 1))}
            className={step}
          >
            +
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
