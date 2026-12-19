"use client";

import { setMovieFavorite, setShowFavorite } from "@/app/actions";
import { useAction } from "@/components/useAction";

export function FavoriteButton({
  kind,
  id,
  favorite,
}: {
  kind: "show" | "movie";
  id: number;
  favorite: boolean;
}) {
  const { pending, error, run } = useAction();
  return (
    <button
      type="button"
      aria-pressed={favorite}
      disabled={pending}
      title={error ?? undefined}
      onClick={() =>
        run(() =>
          kind === "show"
            ? setShowFavorite(id, !favorite)
            : setMovieFavorite(id, !favorite),
        )
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
        favorite
          ? "border-accent bg-accent-soft text-ink"
          : "border-line text-muted hover:text-ink"
      }`}
    >
      <svg viewBox="0 0 16 16" className={`size-4 ${favorite ? "text-accent" : ""}`} fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <path d="M8 13.7S2 10.2 2 6.1A3.1 3.1 0 0 1 8 5a3.1 3.1 0 0 1 6 1.1c0 4.1-6 7.6-6 7.6Z" strokeLinejoin="round" />
      </svg>
      {error ? "Not saved" : "Favourite"}
    </button>
  );
}
