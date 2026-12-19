import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "@/components/Poster";

/** Poster tile linking to a show or movie, with a slot for details underneath. */
export function ShowCard({
  href,
  name,
  posterPath,
  children,
}: {
  /** Page the tile opens, e.g. "/show/123". */
  href: string;
  name: string;
  posterPath: string | null;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2">
      <Link
        href={href}
        className="group block rounded-lg"
        aria-label={name}
      >
        <Poster
          path={posterPath}
          name={name}
          sizes="(min-width: 1024px) 180px, (min-width: 640px) 22vw, 45vw"
          className="transition-transform group-hover:-translate-y-0.5"
        />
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
