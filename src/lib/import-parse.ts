import type {
  Backup,
  ImportEpisode,
  ImportMovie,
  ImportPlan,
  ImportShow,
} from "@/lib/backup";
import { parseCsv } from "@/lib/csv";

// Runs in the browser: turns the chosen files into a plan of shows and
// movies, which is then sent to the server one title at a time.

/**
 * TV Time's data export is a folder of CSV files whose names and columns
 * have changed over the years and are not documented. So nothing here
 * depends on a file name: every row of every CSV is inspected, and whichever
 * of these known column names are present are used.
 */
const COLUMNS = {
  show: ["series_name", "tv_show_name", "show_name", "series", "show"],
  movie: ["movie_name", "movie_title"],
  season: ["season_number", "episode_season_number", "season"],
  episode: ["episode_number", "episode"],
  tvdbId: ["series_id", "tv_show_id", "s_id", "tvdb_id", "show_id"],
  date: ["watched_at", "seen_date", "created_at", "updated_at", "date"],
  kind: ["type", "status", "watch_status", "entity_type", "action"],
  year: ["release_year", "year"],
  releaseDate: ["release_date", "movie_release_date"],
};

function pick(row: Record<string, string>, names: string[]): string {
  for (const name of names) {
    const value = row[name];
    if (value) return value;
  }
  return "";
}

function toInt(text: string): number | null {
  if (!/^\d{1,6}$/.test(text)) return null;
  return Number(text);
}

function toIso(text: string): string | undefined {
  if (!text) return undefined;
  // "2019-05-04 20:11:02" is read as local time unless given a T.
  const date = new Date(text.includes("T") ? text : text.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

const earlier = (a?: string, b?: string) => (a && b ? (a < b ? a : b) : (a ?? b));

export function parseTvTimeCsv(texts: string[]): ImportPlan {
  const shows = new Map<string, ImportShow & { slots: Map<string, ImportEpisode> }>();
  const movies = new Map<string, ImportMovie>();
  let skipped = 0;

  for (const text of texts) {
    for (const row of parseCsv(text)) {
      const kind = Object.entries(row)
        .filter(([key]) => COLUMNS.kind.includes(key))
        .map(([, value]) => value.toLowerCase())
        .join(" ");
      const movieName = pick(row, COLUMNS.movie);
      const showName = pick(row, COLUMNS.show);
      const at = toIso(pick(row, COLUMNS.date));

      if (movieName) {
        const year =
          toInt(pick(row, COLUMNS.year)) ??
          toInt(pick(row, COLUMNS.releaseDate).slice(0, 4)) ??
          undefined;
        const wanted = /to.?watch|watch.?list|want|follow/.test(kind);
        const key = `${movieName.toLowerCase()}|${year ?? ""}`;
        const current = movies.get(key);
        if (!current) {
          movies.set(key, {
            name: movieName,
            year,
            status: wanted ? "WATCHLIST" : "WATCHED",
            at: wanted ? undefined : at,
          });
        } else if (!wanted) {
          // A "watched" row wins over an earlier "want to watch" row.
          current.status = "WATCHED";
          current.at = earlier(current.at, at);
        }
        continue;
      }

      if (!showName) {
        skipped++;
        continue;
      }
      const tvdbId = toInt(pick(row, COLUMNS.tvdbId)) ?? undefined;
      const key = tvdbId ? `id:${tvdbId}` : `name:${showName.toLowerCase()}`;
      let show = shows.get(key);
      if (!show) {
        show = { name: showName, tvdbId, episodes: [], slots: new Map() };
        shows.set(key, show);
      }

      const season = toInt(pick(row, COLUMNS.season));
      const episode = toInt(pick(row, COLUMNS.episode));
      if (season === null || episode === null) continue; // a followed show, no episode
      const slot = `${season}:${episode}`;
      const existing = show.slots.get(slot);
      if (existing) existing.at = earlier(existing.at, at);
      else show.slots.set(slot, { s: season, e: episode, at });
    }
  }

  return {
    shows: [...shows.values()].map(({ slots, ...show }) => ({
      ...show,
      episodes: [...slots.values()],
    })),
    movies: [...movies.values()],
    lists: [],
    skipped,
  };
}

// --- "TV Time Out" JSON export ---------------------------------------------
// A third-party exporter that writes one JSON array of series and one of
// movies. Shapes below list only the fields this importer reads.

type TvTimeOutSeries = {
  id?: { tvdb?: number | null };
  title?: string;
  status?: string;
  is_favorite?: boolean;
  created_at?: string;
  seasons?: {
    number?: number;
    episodes?: {
      number?: number;
      is_watched?: boolean;
      watched_at?: string | null;
      rewatch_count?: number;
      watched_count?: number;
    }[];
  }[];
};

type TvTimeOutMovie = {
  id?: { imdb?: string | null };
  title?: string;
  year?: number;
  created_at?: string;
  watched_at?: string | null;
  is_watched?: boolean;
  is_favorite?: boolean;
  rewatch_count?: number;
};

/**
 * TV Time's states mapped onto this app's three. "Not started yet" becomes
 * "For later" so hundreds of unstarted shows don't flood Up next.
 */
const TV_TIME_STATUS: Record<string, string> = {
  continuing: "WATCHING",
  up_to_date: "WATCHING",
  not_started_yet: "FOR_LATER",
  watch_later: "FOR_LATER",
  stopped: "STOPPED",
};

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

export function parseTvTimeOut(items: unknown[]): ImportPlan {
  const plan: ImportPlan = { shows: [], movies: [], lists: [], skipped: 0 };
  for (const item of items) {
    if (typeof item !== "object" || item === null) {
      plan.skipped++;
      continue;
    }
    if (Array.isArray((item as TvTimeOutSeries).seasons)) {
      const series = item as TvTimeOutSeries;
      const episodes: ImportEpisode[] = [];
      // The export lists every episode, watched or not, so each one's place
      // in the running order is known even if TMDB splits seasons differently.
      const layout: number[] = [];
      let position = 0;
      const seasons = [...(series.seasons ?? [])]
        .filter((s) => isInt(s.number))
        .sort((a, b) => a.number! - b.number!);
      for (const season of seasons) {
        if (!isInt(season.number)) continue;
        const regular = season.number > 0;
        const ordered = [...(season.episodes ?? [])]
          .filter((e) => isInt(e.number))
          .sort((a, b) => a.number! - b.number!);
        if (regular && ordered.length > 0) layout.push(ordered.length);
        for (const ep of ordered) {
          if (regular) position++;
          if (!ep.is_watched || !isInt(ep.number)) continue;
          const count = Math.max(
            isInt(ep.watched_count) ? ep.watched_count : 1,
            1 + (isInt(ep.rewatch_count) ? ep.rewatch_count : 0),
          );
          episodes.push({
            s: season.number,
            e: ep.number,
            ...(regular ? { abs: position } : {}),
            at: ep.watched_at ?? undefined,
            ...(count > 1 ? { count } : {}),
          });
        }
      }
      if (!series.title && !series.id?.tvdb) {
        plan.skipped++;
        continue;
      }
      plan.shows.push({
        name: series.title ?? "",
        tvdbId: series.id?.tvdb ?? undefined,
        status: TV_TIME_STATUS[series.status ?? ""] ?? "WATCHING",
        favorite: series.is_favorite === true,
        addedAt: series.created_at,
        layout,
        episodes,
      });
    } else if ("is_watched" in item && typeof (item as TvTimeOutMovie).title === "string") {
      const movie = item as TvTimeOutMovie;
      const watched = movie.is_watched === true;
      plan.movies.push({
        name: movie.title ?? "",
        imdbId: movie.id?.imdb ?? undefined,
        year: movie.year,
        status: watched ? "WATCHED" : "WATCHLIST",
        at: watched ? (movie.watched_at ?? undefined) : undefined,
        favorite: movie.is_favorite === true,
        count: 1 + (isInt(movie.rewatch_count) ? movie.rewatch_count : 0),
        addedAt: movie.created_at,
      });
    } else {
      plan.skipped++;
    }
  }
  return plan;
}

/** Read a JSON file: this app's own backup, or a TV Time Out export. */
export function parseBackup(text: string): ImportPlan {
  const parsed: unknown = JSON.parse(text);
  if (Array.isArray(parsed)) return parseTvTimeOut(parsed);
  const data = parsed as Partial<Backup>;
  if (data.app !== "cue" || !Array.isArray(data.shows) || !Array.isArray(data.movies)) {
    throw new Error("This JSON file is not an Ahmed Show Tracker backup or a TV Time Out export.");
  }
  return {
    shows: data.shows,
    movies: data.movies,
    lists: Array.isArray(data.lists) ? data.lists : [],
    skipped: 0,
  };
}

/** Build one plan from any mix of backup JSON and TV Time CSV files. */
export function buildPlan(files: { name: string; text: string }[]): ImportPlan {
  const plan: ImportPlan = { shows: [], movies: [], lists: [], skipped: 0 };
  const csv: string[] = [];
  for (const file of files) {
    if (file.name.toLowerCase().endsWith(".json")) {
      const part = parseBackup(file.text);
      plan.shows.push(...part.shows);
      plan.movies.push(...part.movies);
      plan.lists.push(...part.lists);
      plan.skipped += part.skipped;
    } else {
      csv.push(file.text);
    }
  }
  if (csv.length > 0) {
    const part = parseTvTimeCsv(csv);
    plan.shows.push(...part.shows);
    plan.movies.push(...part.movies);
    plan.skipped += part.skipped;
  }
  return plan;
}
