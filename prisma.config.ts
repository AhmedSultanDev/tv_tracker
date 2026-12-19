import { defineConfig } from "prisma/config";

// Local SQLite file. Swap the datasource for Postgres when the app is hosted.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: "file:./dev.db" },
});
