"use client";

import { setEpisodeReaction, setMovieReaction } from "@/app/actions";
import { useAction } from "@/components/useAction";
import { EMOTIONS } from "@/lib/statuses";

type Reaction = {
  rating?: number | null;
  emotion?: string | null;
  favoriteCharacter?: string | null;
};

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-60 ${
    active ? "border-accent bg-accent-soft" : "border-line hover:border-muted"
  }`;

/** Private rating, reaction and favourite character for something watched. */
export function ReactionEditor({
  kind,
  id,
  rating,
  emotion,
  favoriteCharacter = null,
  characters = [],
}: {
  kind: "episode" | "movie";
  id: number;
  rating: number | null;
  emotion: string | null;
  favoriteCharacter?: string | null;
  /** Character names to choose a favourite from. Episodes only. */
  characters?: string[];
}) {
  const { pending, error, run } = useAction();
  const save = (reaction: Reaction) =>
    run(() =>
      kind === "episode"
        ? setEpisodeReaction(id, reaction)
        : setMovieReaction(id, reaction),
    );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="mb-2 text-sm font-semibold">Your rating</h3>
        <div className="flex items-center gap-1" role="group" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={pending}
              aria-pressed={rating === n}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
              // Clicking the current rating again clears it.
              onClick={() => save({ rating: rating === n ? null : n })}
              className={`rounded p-0.5 disabled:opacity-60 ${
                rating !== null && n <= rating ? "text-accent" : "text-line hover:text-muted"
              }`}
            >
              <svg viewBox="0 0 20 20" className="size-7" fill="currentColor" aria-hidden>
                <path d="m10 1.8 2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />
              </svg>
            </button>
          ))}
          <span className="ml-2 text-sm text-muted">
            {rating ? `${rating} / 5` : "Not rated"}
          </span>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">How it felt</h3>
        <div className="flex flex-wrap gap-2">
          {EMOTIONS.map((e) => (
            <button
              key={e.id}
              type="button"
              disabled={pending}
              aria-pressed={emotion === e.id}
              onClick={() => save({ emotion: emotion === e.id ? null : e.id })}
              className={chip(emotion === e.id)}
            >
              <span aria-hidden>{e.icon}</span> {e.label}
            </button>
          ))}
        </div>
      </div>

      {characters.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Favourite character</h3>
          <div className="flex flex-wrap gap-2">
            {characters.map((name) => (
              <button
                key={name}
                type="button"
                disabled={pending}
                aria-pressed={favoriteCharacter === name}
                onClick={() =>
                  save({ favoriteCharacter: favoriteCharacter === name ? null : name })
                }
                className={chip(favoriteCharacter === name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
