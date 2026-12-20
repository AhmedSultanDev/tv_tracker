"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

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

/** Pill links across the header. Phones get the tab bar instead. */
function Links({ pathname }: { pathname: string | null }) {
  return (
    <nav
      className="-mx-1 hidden min-w-0 gap-1 overflow-x-auto px-1 py-1 text-sm sm:flex"
      aria-label="Main"
    >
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

const TABS: {
  href: string;
  label: string;
  /** Path prefixes that light this tab up, besides its own address. */
  sections: string[];
  icon: ReactNode;
}[] = [
  {
    href: "/",
    label: "Up next",
    sections: [],
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M10 8.5v7l5.5-3.5z" fill="currentColor" strokeLinejoin="round" />
      </>
    ),
  },
  {
    href: "/shows",
    label: "Shows",
    sections: ["/show"],
    icon: (
      <>
        <rect x="3" y="7" width="18" height="12" rx="2.5" />
        <path d="M8.5 3 12 7l3.5-4" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    href: "/movies",
    label: "Movies",
    sections: ["/movie"],
    icon: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2.5" />
        <path d="M8 3v18M16 3v18M4 7.5h4M4 12h4M4 16.5h4M16 7.5h4M16 12h4M16 16.5h4" />
      </>
    ),
  },
  {
    href: "/search",
    label: "Search",
    sections: [],
    icon: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    href: "/more",
    label: "More",
    sections: ["/calendar", "/lists", "/discover", "/stats", "/settings", "/alerts"],
    icon: (
      <g fill="currentColor" stroke="none">
        <circle cx="5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="19" cy="12" r="1.8" />
      </g>
    ),
  },
];

/** Phone navigation: a bar of tabs fixed to the bottom of the screen. */
function Tabs({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Main"
      className="tab-bar fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur sm:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map((tab) => {
          const active =
            pathname === tab.href ||
            [tab.href, ...tab.sections].some(
              (base) => base !== "/" && pathname?.startsWith(`${base}/`),
            ) ||
            tab.sections.includes(pathname ?? "");
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2 : 1.6}
                  aria-hidden
                >
                  {tab.icon}
                </svg>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function TabBar() {
  return <Tabs pathname={usePathname()} />;
}

/** Same tabs with none highlighted, shown until the current path is known. */
export function TabBarFallback() {
  return <Tabs pathname={null} />;
}
