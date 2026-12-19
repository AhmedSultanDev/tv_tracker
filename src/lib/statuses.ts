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

/** Personal reactions to an episode or movie. */
export const EMOTIONS = [
  { id: "loved", label: "Loved it", icon: "😍" },
  { id: "funny", label: "Funny", icon: "😂" },
  { id: "shocked", label: "Shocked", icon: "😱" },
  { id: "tense", label: "Tense", icon: "😬" },
  { id: "sad", label: "Sad", icon: "😢" },
  { id: "confused", label: "Confused", icon: "🤔" },
  { id: "bored", label: "Bored", icon: "😴" },
] as const;
export type EmotionId = (typeof EMOTIONS)[number]["id"];
