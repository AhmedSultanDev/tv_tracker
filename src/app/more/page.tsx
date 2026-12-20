import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "More" };

const ROWS = [
  { href: "/calendar", label: "Calendar", hint: "What airs when" },
  { href: "/lists", label: "Lists", hint: "Your own collections" },
  { href: "/discover", label: "Discover", hint: "Find something new" },
  { href: "/stats", label: "Stats", hint: "How much you've watched" },
  { href: "/alerts", label: "Alerts", hint: "New episodes and releases" },
  { href: "/settings", label: "Settings", hint: "Theme, backup and import" },
];

/** Where the phone tab bar's "More" tab lands: every section without a tab. */
export default function MorePage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">More</h1>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {ROWS.map((row) => (
          <li key={row.href}>
            <Link href={row.href} className="flex items-center gap-3 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{row.label}</span>
                <span className="block text-sm text-muted">{row.hint}</span>
              </span>
              <svg
                viewBox="0 0 20 20"
                className="size-5 shrink-0 text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden
              >
                <path d="m7.5 4.5 5.5 5.5-5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
