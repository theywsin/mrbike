import { runner } from "node-pg-migrate";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

await runner({
  databaseUrl,
  dir: "migrations",
  direction: "up",
  migrationsTable: "pgmigrations",
});
