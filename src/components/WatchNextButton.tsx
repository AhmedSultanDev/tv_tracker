"use client";

import { useState, useTransition } from "react";
import { setEpisodeWatched } from "@/app/actions";

export function WatchNextButton({
  episodeId,
  label,
}: {
  episodeId: number;
  /** Accessible name, e.g. "Mark Severance S01E02 watched". */
  label: string;
}) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-label={label}
        disabled={pending}
        onClick={() => {
          setFailed(false);
          startTransition(async () => {
            try {
              await setEpisodeWatched(episodeId, true);
            } catch {
              setFailed(true);
            }
          });
        }}
        className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-accent text-accent transition-colors hover:bg-accent hover:text-accent-ink disabled:opacity-50"
      >
        <svg viewBox="0 0 16 16" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m3 8.5 3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {failed && (
        <span role="alert" className="text-xs text-accent">
          Not saved
        </span>
      )}
    </div>
  );
}
