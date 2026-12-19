"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { MONTHS, type FilterOptions, type Filters } from "@/lib/filters";

const selectClass =
  "h-9 rounded-full border border-line bg-surface px-3 text-sm text-ink hover:border-ink focus:border-accent focus:outline-none";

/** Dropdowns that narrow the library. The choice lives in the page address. */
export function LibraryFilters({
  path,
  options,
  current,
  shown,
  total,
  yearLabel,
}: {
  path: string;
  options: FilterOptions;
  current: Filters;
  shown: number;
  total: number;
  /** What the year and month refer to, e.g. "Released". */
  yearLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const active = Boolean(
    current.genre || current.country || current.year || current.month,
  );

  function go(next: Filters) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, value);
    }
    const search = query.toString();
    startTransition(() => {
      router.replace(search ? `${path}?${search}` : path, { scroll: false });
    });
  }

  const set = (key: keyof Filters) => (event: React.ChangeEvent<HTMLSelectElement>) =>
    go({ ...current, [key]: event.target.value });

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${pending ? "opacity-70" : ""}`}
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
        className={selectClass}
      >
        <option value="">Any month</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={String(i + 1)}>
            {name}
          </option>
        ))}
      </select>
      {active && (
        <>
          <button
            type="button"
            onClick={() => go({ genre: "", country: "", year: "", month: "" })}
            className="h-9 rounded-full px-3 text-sm text-muted hover:text-ink"
          >
            Clear
          </button>
          <span className="text-sm text-muted" aria-live="polite">
            {shown} of {total}
          </span>
        </>
      )}
    </div>
  );
}
