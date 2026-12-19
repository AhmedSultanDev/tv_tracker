/** Today's date on the server's clock as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function hasAired(airDate: string | null, now: string) {
  return airDate !== null && airDate <= now;
}

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(airDate: string | null) {
  if (!airDate) return "Date not announced";
  return dateFormat.format(new Date(`${airDate}T00:00:00Z`));
}

/** Whole days from `now` until `airDate` (both YYYY-MM-DD). */
export function daysUntil(airDate: string, now: string) {
  const ms =
    new Date(`${airDate}T00:00:00Z`).getTime() -
    new Date(`${now}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

export function episodeCode(season: number, number: number) {
  return `S${String(season).padStart(2, "0")}E${String(number).padStart(2, "0")}`;
}

const dayFormat = new Intl.DateTimeFormat("en", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** "Friday, January 3" for a YYYY-MM-DD date. */
export function formatDay(date: string) {
  return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** The YYYY-MM-DD date `days` after (or before, if negative) `date`. */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
