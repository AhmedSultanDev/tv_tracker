import Image from "next/image";
import type { ReactNode } from "react";
import { Poster } from "@/components/Poster";
import { posterUrl } from "@/lib/tmdb";

/** Page header for a show or movie: backdrop, poster, title, facts, actions. */
export function MediaHero({
  title,
  posterPath,
  backdropPath,
  facts,
  score = 0,
  votes = 0,
  genres,
  children,
}: {
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  /** Short facts joined with dots, e.g. year and status. Empty ones are dropped. */
  facts: (string | null | undefined)[];
  /** TMDB's average score out of 10. Hidden when 0 (nobody has voted). */
  score?: number;
  /** How many votes the score is based on. */
  votes?: number;
  genres: string[];
  /** Action buttons. */
  children: ReactNode;
}) {
  const backdrop = posterUrl(backdropPath, "w1280");
  return (
    <div className="relative -mx-4 -mt-8 mb-8 overflow-hidden px-4 pb-6 pt-8">
      {backdrop && (
        <Image
          src={backdrop}
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover opacity-25"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent to-bg" />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <Poster
          path={posterPath}
          name={title}
          sizes="176px"
          className="w-32 shrink-0 shadow-lg sm:w-44"
        />
        <div className="min-w-0 space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="text-sm text-muted">
            {score > 0 && (
              <>
                <span className="font-semibold text-ink">
                  <span aria-hidden className="text-amber-500">★ </span>
                  {score.toFixed(1)}
                </span>
                <span>
                  {" "}
                  on TMDB
                  {votes > 0
                    ? ` (${votes.toLocaleString("en")} ${votes === 1 ? "vote" : "votes"})`
                    : ""}
                  {" · "}
                </span>
              </>
            )}
            {facts.filter(Boolean).join(" · ")}
          </p>
          {genres.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {genres.map((genre) => (
                <li
                  key={genre}
                  className="rounded-full border border-line bg-surface/70 px-2.5 py-0.5 text-xs"
                >
                  {genre}
                </li>
              ))}
            </ul>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
