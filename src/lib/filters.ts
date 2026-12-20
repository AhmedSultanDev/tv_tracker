/** Filtering by genre, country of origin, release year or month, and TMDB score. */

export type FilterParams = Promise<{
  /** Text to find in the title. */
  q?: string | string[];
  genre?: string | string[];
  country?: string | string[];
  year?: string | string[];
  month?: string | string[];
  rating?: string | string[];
}>;

export type Filters = {
  genre: string;
  country: string;
  /** Four digits, or "" for any year. */
  year: string;
  /** "1" to "12", or "" for any month. */
  month: string;
  /** Lowest TMDB score out of 10 to show, "5" to "9", or "" for any. */
  rating: string;
};

export type FilterOptions = {
  genres: string[];
  countries: { code: string; name: string }[];
  years: string[];
};

type Filterable = {
  genres: string[];
  countries: string[];
  /** Release or first-air date, YYYY-MM-DD. */
  date: string | null;
  /** TMDB's average score out of 10; 0 when nobody has voted. */
  score: number;
};

export const RATINGS = ["9", "8", "7", "6", "5"];

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Read a JSON array of strings stored in a text column. */
export function parseList(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function readFilters(params: Awaited<FilterParams>): Filters {
  const year = first(params.year);
  const month = Number(first(params.month));
  return {
    genre: first(params.genre).slice(0, 60),
    country: /^[A-Z]{2}$/.test(first(params.country)) ? first(params.country) : "",
    year: /^\d{4}$/.test(year) ? year : "",
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? String(month) : "",
    rating: RATINGS.includes(first(params.rating)) ? first(params.rating) : "",
  };
}

/** The text typed into a library page's search field. */
export function readQuery(params: Awaited<FilterParams>): string {
  return first(params.q).trim().slice(0, 100);
}

/** Lower case with accents removed, so "pokemon" finds "Pokémon". */
function plain(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Keep the items whose title contains every word of the query, in any order. */
export function searchTitles<T>(
  items: T[],
  query: string,
  titleOf: (item: T) => string,
): T[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const title = plain(titleOf(item));
    return words.every((word) => title.includes(word));
  });
}

export function hasFilters(f: Filters) {
  return Boolean(f.genre || f.country || f.year || f.month || f.rating);
}

export function applyFilters<T extends Filterable>(items: T[], f: Filters): T[] {
  if (!hasFilters(f)) return items;
  return items.filter((item) => {
    if (f.genre && !item.genres.includes(f.genre)) return false;
    if (f.country && !item.countries.includes(f.country)) return false;
    if (f.year && item.date?.slice(0, 4) !== f.year) return false;
    if (f.month && Number(item.date?.slice(5, 7)) !== Number(f.month)) return false;
    if (f.rating && item.score < Number(f.rating)) return false;
    return true;
  });
}

/** The choices worth offering: only values that appear in the library. */
export function filterOptions(items: Filterable[]): FilterOptions {
  const genres = new Set<string>();
  const countries = new Set<string>();
  const years = new Set<string>();
  for (const item of items) {
    item.genres.forEach((g) => genres.add(g));
    item.countries.forEach((c) => countries.add(c));
    if (item.date) years.add(item.date.slice(0, 4));
  }
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const nameOf = (code: string) => {
    try {
      return names.of(code) ?? code;
    } catch {
      return code;
    }
  };
  return {
    genres: [...genres].sort((a, b) => a.localeCompare(b)),
    countries: [...countries]
      .map((code) => ({ code, name: nameOf(code) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    years: [...years].sort((a, b) => b.localeCompare(a)),
  };
}
