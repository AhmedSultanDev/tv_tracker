"use client";

import { setEpisodeWatched } from "@/app/actions";
import { useAction } from "@/components/useAction";

export function EpisodeWatchButton({
  episodeId,
  watched,
  aired,
}: {
  episodeId: number;
  watched: boolean;
  aired: boolean;
}) {
  const { pending, error, run } = useAction();
  if (!aired && !watched) {
    return <p className="text-sm text-muted">This episode has not aired yet.</p>;
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setEpisodeWatched(episodeId, !watched))}
        className={
          watched
            ? "rounded-full border border-line px-4 py-1.5 text-sm text-muted hover:text-ink disabled:opacity-60"
            : "rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60"
        }
      >
        {watched ? "Mark as not watched" : "Mark watched"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
