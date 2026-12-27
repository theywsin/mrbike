import "server-only";
import { Pool } from "pg";

const development = process.env.NODE_ENV === "development";
let pool = development ? globalThis.mrbikeDevelopmentDatabasePool : undefined;

export function getDatabase() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required");
    }

    const timeout = Math.max(1000, Number.parseInt(process.env.DATABASE_TIMEOUT_MS, 10) || 3000);
    pool = new Pool({
      connectionString,
      max: Math.max(1, Number.parseInt(process.env.DATABASE_POOL_MAX, 10) || 10),
      connectionTimeoutMillis: timeout,
      query_timeout: timeout,
    });
    pool.on("error", () => {
      console.error("An idle PostgreSQL connection failed");
    });
    if (development) globalThis.mrbikeDevelopmentDatabasePool = pool;
  }

  return pool;
}
