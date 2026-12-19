"use client";

import { useState, useTransition } from "react";
import { removeShow, setShowStatus } from "@/app/actions";
import {
  SHOW_STATUSES,
  STATUS_LABELS,
  type ShowStatus,
} from "@/lib/statuses";

export function StatusControl({
  showId,
  showName,
  status,
}: {
  showId: number;
  showName: string;
  status: ShowStatus | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
      } catch {
        setError("That change was not saved. Try again.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {status === null ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setShowStatus(showId, "WATCHING"))}
              className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60"
            >
              Add to my shows
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setShowStatus(showId, "FOR_LATER"))}
              className="rounded-full border border-line px-5 py-2 text-sm font-semibold hover:bg-line/50 disabled:opacity-60"
            >
              Save for later
            </button>
          </>
        ) : (
          <>
            <div
              role="group"
              aria-label="Status"
              className="inline-flex rounded-full border border-line bg-surface p-0.5"
            >
              {SHOW_STATUSES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={status === value}
                  disabled={pending}
                  onClick={() => {
                    if (status !== value) run(() => setShowStatus(showId, value));
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    status === value
                      ? "bg-ink text-bg"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {STATUS_LABELS[value]}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (
                  window.confirm(
                    `Remove ${showName} from your shows? Its watch history will be deleted.`,
                  )
                ) {
                  run(() => removeShow(showId));
                }
              }}
              className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-accent disabled:opacity-60"
            >
              Remove
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
