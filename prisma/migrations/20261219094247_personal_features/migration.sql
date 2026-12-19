-- CreateTable
CREATE TABLE "List" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "List_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ListItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "listId" INTEGER NOT NULL,
    "showId" INTEGER,
    "movieId" INTEGER,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ListItem_listId_fkey" FOREIGN KEY ("listId") REFERENCES "List" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ListItem_showId_fkey" FOREIGN KEY ("showId") REFERENCES "Show" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ListItem_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movie" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "region" TEXT NOT NULL DEFAULT 'US',
    "alertsSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("createdAt", "id", "name") SELECT "createdAt", "id", "name" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE TABLE "new_UserMovie" (
    "userId" INTEGER NOT NULL,
    "movieId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WATCHLIST',
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "watchedAt" DATETIME,
    "favorite" BOOLEAN NOT NULL DEFAULT false,
    "watchCount" INTEGER NOT NULL DEFAULT 1,
    "rating" INTEGER,
    "emotion" TEXT,

    PRIMARY KEY ("userId", "movieId"),
    CONSTRAINT "UserMovie_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserMovie_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movie" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserMovie" ("addedAt", "movieId", "status", "userId", "watchedAt") SELECT "addedAt", "movieId", "status", "userId", "watchedAt" FROM "UserMovie";
DROP TABLE "UserMovie";
ALTER TABLE "new_UserMovie" RENAME TO "UserMovie";
CREATE TABLE "new_UserShow" (
    "userId" INTEGER NOT NULL,
    "showId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WATCHING',
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "favorite" BOOLEAN NOT NULL DEFAULT false,
    "includeSpecials" BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY ("userId", "showId"),
    CONSTRAINT "UserShow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserShow_showId_fkey" FOREIGN KEY ("showId") REFERENCES "Show" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserShow" ("addedAt", "showId", "status", "userId") SELECT "addedAt", "showId", "status", "userId" FROM "UserShow";
DROP TABLE "UserShow";
ALTER TABLE "new_UserShow" RENAME TO "UserShow";
CREATE TABLE "new_WatchedEpisode" (
    "userId" INTEGER NOT NULL,
    "episodeId" INTEGER NOT NULL,
    "showId" INTEGER NOT NULL,
    "watchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "count" INTEGER NOT NULL DEFAULT 1,
    "rating" INTEGER,
    "emotion" TEXT,
    "favoriteCharacter" TEXT,

    PRIMARY KEY ("userId", "episodeId"),
    CONSTRAINT "WatchedEpisode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WatchedEpisode_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WatchedEpisode" ("episodeId", "showId", "userId", "watchedAt") SELECT "episodeId", "showId", "userId", "watchedAt" FROM "WatchedEpisode";
DROP TABLE "WatchedEpisode";
ALTER TABLE "new_WatchedEpisode" RENAME TO "WatchedEpisode";
CREATE INDEX "WatchedEpisode_userId_showId_idx" ON "WatchedEpisode"("userId", "showId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ListItem_listId_showId_key" ON "ListItem"("listId", "showId");

-- CreateIndex
CREATE UNIQUE INDEX "ListItem_listId_movieId_key" ON "ListItem"("listId", "movieId");
