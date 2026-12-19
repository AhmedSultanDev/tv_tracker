"use client";

import { useState, useTransition } from "react";
import { setShowStatus } from "@/app/actions";

/** Compact add button for show cards. Shows a tick once the show is added. */
export function AddShowButton({
  showId,
  inLibrary,
}: {
  showId: number;
  inLibrary: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  if (inLibrary) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m3 8.5 3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Added
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setFailed(false);
        startTransition(async () => {
          try {
            await setShowStatus(showId, "WATCHING");
          } catch {
            setFailed(true);
          }
        });
      }}
      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {pending ? "Adding…" : failed ? "Failed. Retry" : "Add"}
    </button>
  );
}
