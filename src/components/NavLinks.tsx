"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Up next" },
  { href: "/calendar", label: "Calendar" },
  { href: "/shows", label: "Shows" },
  { href: "/movies", label: "Movies" },
  { href: "/lists", label: "Lists" },
  { href: "/discover", label: "Discover" },
  { href: "/stats", label: "Stats" },
  { href: "/search", label: "Search" },
];

function Links({ pathname }: { pathname: string | null }) {
  return (
    <nav className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 py-1 text-sm" aria-label="Main">
      {LINKS.map((link) => {
        const active =
          pathname === link.href ||
          (link.href !== "/" && pathname?.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3 py-1.5 font-medium transition-colors ${
              active
                ? "bg-ink text-bg"
                : "text-muted hover:bg-line/60 hover:text-ink"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavLinks() {
  return <Links pathname={usePathname()} />;
}

/** Same links with none highlighted, shown until the current path is known. */
export function NavLinksFallback() {
  return <Links pathname={null} />;
}
