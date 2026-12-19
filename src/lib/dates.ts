/** Today's date on the server's clock as YYYY-MM-DD. */
export function today(): string {
  return localDate(new Date());
}

/** A moment as YYYY-MM-DD on the server's clock. */
export function localDate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/** Noon on a YYYY-MM-DD day, or null if the text is not a real date. */
export function parseLocalDate(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const d = new Date(year, month - 1, day, 12);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
    ? d
    : null;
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
  if (season === 0) return `Special ${number}`;
  return `S${String(season).padStart(2, "0")}E${String(number).padStart(2, "0")}`;
}

/** "3d 4h", "4h 12m" or "45m". */
export function formatDuration(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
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
