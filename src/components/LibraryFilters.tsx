"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import {
  MONTHS,
  RATINGS,
  hasFilters,
  type FilterOptions,
  type Filters,
  type SortOption,
} from "@/lib/filters";

const selectClass =
  "h-10 w-full min-w-0 rounded-full border border-line bg-surface px-3 text-sm text-ink hover:border-ink focus:border-accent focus:outline-none sm:h-9 sm:w-auto sm:max-w-56";

const NO_FILTERS: Filters = { genre: "", country: "", year: "", month: "", rating: "" };

/**
 * Sort and Filter buttons; pressing one opens its options underneath. The
 * choices live in the page address.
 */
export function LibraryFilters({
  path,
  options,
  current,
  sort,
  keep,
  monthNeedsYear = false,
  shown,
  total,
  yearLabel,
}: {
  path: string;
  options: FilterOptions;
  current: Filters;
  /** Orders to offer, the first being the page's default. Omit to hide Sort. */
  sort?: { current: string; options: SortOption[] };
  /** Other address parameters to carry along, such as the search text. */
  keep?: Record<string, string>;
  /** Set when a month can only be chosen together with a year. */
  monthNeedsYear?: boolean;
  shown?: number;
  total?: number;
  /** What the year and month refer to, e.g. "Released". */
  yearLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState<"sort" | "filter" | null>(null);
  const panelId = useId();
  const active = hasFilters(current);
  const filterCount = Object.values(current).filter(Boolean).length;
  const sortLabel = sort?.options.find((o) => o.value === sort.current && o.value)?.label;

  function go(next: Filters, nextSort = sort?.current ?? "") {
    const query = new URLSearchParams(keep);
    if (monthNeedsYear && !next.year) next = { ...next, month: "" };
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, value);
    }
    if (nextSort) query.set("sort", nextSort);
    const search = query.toString();
    startTransition(() => {
      router.replace(search ? `${path}?${search}` : path, { scroll: false });
    });
  }

  const set = (key: keyof Filters) => (event: React.ChangeEvent<HTMLSelectElement>) =>
    go({ ...current, [key]: event.target.value });

  const toggle = (panel: "sort" | "filter") =>
    setOpen((now) => (now === panel ? null : panel));

  const buttonClass = (panel: "sort" | "filter", inUse: boolean) =>
    `flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium sm:h-9 ${
      open === panel
        ? "border-ink bg-ink text-bg"
        : inUse
          ? "border-accent bg-accent-soft text-ink"
          : "border-line bg-surface text-ink hover:border-ink"
    }`;

  return (
    <div className={pending ? "opacity-70" : ""}>
      <div className="flex flex-wrap items-center gap-2">
        {sort && (
          <button
            type="button"
            onClick={() => toggle("sort")}
            aria-expanded={open === "sort"}
            aria-controls={panelId}
            className={buttonClass("sort", Boolean(sortLabel))}
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M6 4v12M6 16l-3-3M6 16l3-3M14 16V4M14 4l-3 3M14 4l3 3" />
            </svg>
            {sortLabel ? `Sort: ${sortLabel}` : "Sort"}
          </button>
        )}
        <button
          type="button"
          onClick={() => toggle("filter")}
          aria-expanded={open === "filter"}
          aria-controls={panelId}
          className={buttonClass("filter", active)}
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M3 5.5h14M5.5 10h9M8 14.5h4" />
          </svg>
          {active ? `Filter (${filterCount})` : "Filter"}
        </button>
        {active && (
          <>
            <button
              type="button"
              onClick={() => go(NO_FILTERS)}
              className="h-10 rounded-full px-2 text-sm text-muted hover:text-ink sm:h-9"
            >
              Clear filters
            </button>
            {shown !== undefined && total !== undefined && (
              <span className="text-sm text-muted" aria-live="polite">
                {shown} of {total}
              </span>
            )}
          </>
        )}
      </div>

      {open === "sort" && sort && (
        <div
          id={panelId}
          role="radiogroup"
          aria-label="Sort by"
          className="mt-3 overflow-hidden rounded-xl border border-line bg-surface sm:max-w-xs"
        >
          {sort.options.map((option) => {
            const chosen = option.value === sort.current;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => {
                  go(current, option.value);
                  setOpen(null);
                }}
                className={`flex w-full items-center justify-between gap-3 border-b border-line px-4 py-3 text-left text-sm last:border-b-0 sm:py-2.5 ${
                  chosen ? "font-semibold text-accent" : "hover:bg-line/40"
                }`}
              >
                {option.label}
                {chosen && (
                  <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}

      {open === "filter" && (
        <div
          id={panelId}
          className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
        >
          <select
            aria-label="Genre"
            value={current.genre}
            onChange={set("genre")}
            className={selectClass}
          >
            <option value="">All genres</option>
            {options.genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            aria-label="Country of origin"
            value={current.country}
            onChange={set("country")}
            className={selectClass}
          >
            <option value="">All countries</option>
            {options.countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label={`${yearLabel}, year`}
            value={current.year}
            onChange={set("year")}
            className={selectClass}
          >
            <option value="">{yearLabel}: any year</option>
            {options.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            aria-label={`${yearLabel}, month`}
            value={current.month}
            onChange={set("month")}
            disabled={monthNeedsYear && !current.year}
            title={
              monthNeedsYear && !current.year ? "Choose a year first" : undefined
            }
            className={`${selectClass} disabled:opacity-50 disabled:hover:border-line`}
          >
            <option value="">Any month</option>
            {MONTHS.map((name, i) => (
              <option key={name} value={String(i + 1)}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="TMDB score"
            value={current.rating}
            onChange={set("rating")}
            className={selectClass}
          >
            <option value="">Any score</option>
            {RATINGS.map((r) => (
              <option key={r} value={r}>
                {r}+ on TMDB
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
