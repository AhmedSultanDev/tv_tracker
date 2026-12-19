// Kept free of server-only imports so client components can use it.
export const SHOW_STATUSES = ["WATCHING", "FOR_LATER", "STOPPED"] as const;
export type ShowStatus = (typeof SHOW_STATUSES)[number];

export const STATUS_LABELS: Record<ShowStatus, string> = {
  WATCHING: "Watching",
  FOR_LATER: "For later",
  STOPPED: "Stopped",
};

export const MOVIE_STATUSES = ["WATCHLIST", "WATCHED"] as const;
export type MovieStatus = (typeof MOVIE_STATUSES)[number];

export const MOVIE_STATUS_LABELS: Record<MovieStatus, string> = {
  WATCHLIST: "Watchlist",
  WATCHED: "Watched",
};
