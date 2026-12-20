import "server-only";
import { Pool } from "pg";

let pool;

export function getDatabase() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required");
    }

    pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 3000,
      query_timeout: 3000,
    });
    pool.on("error", () => {
      console.error("An idle PostgreSQL connection failed");
    });
  }

  return pool;
}
