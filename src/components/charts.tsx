import Link from "next/link";
import type { Ranked } from "@/lib/stats";

/** "3d 4h", "4h 12m" or "45m". */
export function formatDuration(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </div>
  );
}

/**
 * Ranked horizontal bars. Every row prints its value, so the list is its
 * own table and needs no legend or tooltip.
 */
export function BarList({ rows }: { rows: Ranked[] }) {
  const max = Math.max(...rows.map((r) => r.minutes), 1);
  return (
    <ol className="space-y-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            {row.href ? (
              <Link href={row.href} className="truncate hover:underline">
                {row.label}
              </Link>
            ) : (
              <span className="truncate">{row.label}</span>
            )}
            <span className="shrink-0 tabular-nums text-muted">
              {formatDuration(row.minutes)}
            </span>
          </div>
          <div className="h-2 rounded-r bg-line/50">
            <div
              className="h-full rounded-r bg-series"
              style={{ width: `${Math.max((row.minutes / max) * 100, 1)}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

const monthName = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const monthFull = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const asDate = (key: string) => new Date(`${key}-01T00:00:00Z`);

/** Twelve columns, one per month. Hover or focus a column for its value. */
export function MonthChart({
  months,
}: {
  months: { key: string; minutes: number }[];
}) {
  const max = Math.max(...months.map((m) => m.minutes), 1);
  const peak = months.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  return (
    <figure>
      <div className="flex h-44 items-end gap-0.5 border-b border-line pt-6 sm:gap-1">
        {months.map((m) => {
          const label = `${monthFull.format(asDate(m.key))}: ${formatDuration(m.minutes)}`;
          const isPeak = m.key === peak.key && peak.minutes > 0;
          return (
            <div
              key={m.key}
              tabIndex={0}
              role="img"
              aria-label={label}
              className="group relative flex h-full flex-1 items-end justify-center rounded-t outline-offset-0 hover:bg-line/40 focus-visible:bg-line/40"
            >
              {m.minutes > 0 && (
                <div
                  className="w-full max-w-10 rounded-t bg-series"
                  style={{ height: `${Math.max((m.minutes / max) * 100, 2)}%` }}
                />
              )}
              {/* The tallest month is labelled outright; every month on hover. */}
              {isPeak && (
                <span
                  className="pointer-events-none absolute mb-1 whitespace-nowrap text-xs tabular-nums text-muted group-hover:opacity-0 group-focus-visible:opacity-0"
                  style={{ bottom: `${(m.minutes / max) * 100}%` }}
                >
                  {formatDuration(m.minutes)}
                </span>
              )}
              <span className="pointer-events-none absolute bottom-full z-10 -mb-5 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-bg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-0.5 text-center text-xs text-muted sm:gap-1" aria-hidden>
        {months.map((m) => (
          <span key={m.key} className="flex-1 truncate">
            {monthName.format(asDate(m.key))}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-block text-xs text-muted underline-offset-2 hover:underline">
          Show as a table
        </summary>
        <table className="mt-2 w-full max-w-xs text-left">
          <thead className="text-xs text-muted">
            <tr>
              <th className="py-1 font-normal">Month</th>
              <th className="py-1 text-right font-normal">Time logged</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.key} className="border-t border-line">
                <td className="py-1">{monthFull.format(asDate(m.key))}</td>
                <td className="py-1 text-right tabular-nums">
                  {formatDuration(m.minutes)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
