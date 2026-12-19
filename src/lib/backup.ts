// Shapes shared by export, restore and the TV Time importer. Kept free of
// server-only imports so the browser can build these from an uploaded file.

export type ImportEpisode = {
  s: number;
  e: number;
  /**
   * Position among the show's regular episodes in the source's own order,
   * starting at 1. Lets an import survive a different season split.
   */
  abs?: number;
  /** ISO timestamp of when it was watched. */
  at?: string;
  count?: number;
  rating?: number;
  emotion?: string;
  character?: string;
};

export type ImportShow = {
  tmdbId?: number;
  tvdbId?: number;
  name: string;
  status?: string;
  favorite?: boolean;
  includeSpecials?: boolean;
  addedAt?: string;
  /** Episodes per regular season in the source, first season first. */
  layout?: number[];
  episodes: ImportEpisode[];
};

export type ImportMovie = {
  tmdbId?: number;
  /** IMDb id such as "tt1649418". */
  imdbId?: string;
  name: string;
  year?: number;
  status: string;
  at?: string;
  favorite?: boolean;
  count?: number;
  rating?: number;
  emotion?: string;
  addedAt?: string;
};

export type ImportList = {
  name: string;
  items: { type: "show" | "movie"; tmdbId: number }[];
};

export type Backup = {
  app: "cue";
  version: 1;
  exportedAt: string;
  shows: ImportShow[];
  movies: ImportMovie[];
  lists: ImportList[];
};

export type ImportPlan = {
  shows: ImportShow[];
  movies: ImportMovie[];
  lists: ImportList[];
  /** Rows that could not be understood. */
  skipped: number;
};

export type ImportResult =
  | {
      ok: true;
      title: string;
      added: number;
      already: number;
      missing: number;
      /**
       * Set when the title was matched by searching its name instead of by
       * an id, so it may be the wrong one: the name as written in the file.
       */
      guessedFrom?: string;
      /** True when episodes were matched by running order, not season number. */
      byOrder?: boolean;
    }
  | { ok: false; title: string; reason: string };
