import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "@/components/Poster";

/** Poster tile linking to a show or movie, with a slot for details underneath. */
export function ShowCard({
  href,
  name,
  posterPath,
  score = 0,
  votes = 0,
  children,
}: {
  /** Page the tile opens, e.g. "/show/123". */
  href: string;
  name: string;
  posterPath: string | null;
  /** TMDB's average score out of 10, and how many votes it is based on. */
  score?: number;
  votes?: number;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2">
      <Link
        href={href}
        className="group relative block rounded-lg"
        aria-label={
          score > 0
            ? `${name}, TMDB score ${score.toFixed(1)}${votes > 0 ? ` from ${votes.toLocaleString("en")} votes` : ""}`
            : name
        }
      >
        <Poster
          path={posterPath}
          name={name}
          sizes="(min-width: 1024px) 180px, (min-width: 640px) 22vw, 45vw"
          className="transition-transform group-hover:-translate-y-0.5"
        />
        {score > 0 && (
          // Dark plate so the badge reads on any poster, in either theme.
          <span
            aria-hidden
            className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white shadow-sm ring-1 ring-white/15 transition-transform group-hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 16 16" className="size-3 fill-amber-400">
              <path d="M8 1.3l2.06 4.18 4.61.67-3.33 3.25.78 4.6L8 11.83 3.88 14l.78-4.6L1.33 6.15l4.61-.67L8 1.3z" />
            </svg>
            {score.toFixed(1)}
            {votes > 0 && (
              <span className="font-normal text-white/70">
                ({votes.toLocaleString("en")})
              </span>
            )}
          </span>
        )}
      </Link>
      <div className="space-y-1.5">
        <Link
          href={href}
          className="line-clamp-2 text-sm font-medium leading-snug hover:underline"
          tabIndex={-1}
          aria-hidden
        >
          {name}
        </Link>
        {children}
      </div>
    </li>
  );
}

export function ShowGrid({ children }: { children: ReactNode }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-5">
      {children}
    </ul>
  );
}

/** One horizontally scrolling row of tiles. */
export function ShowRow({ children }: { children: ReactNode }) {
  return (
    <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-3 [&>li]:w-32 [&>li]:shrink-0 sm:[&>li]:w-36">
      {children}
    </ul>
  );
}
