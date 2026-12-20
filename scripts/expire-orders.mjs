import { Pool } from "pg";
import { setTimeout as sleep } from "node:timers/promises";
import { expireReservations } from "../src/server/commerce/reservations.mjs";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
const interval = new AbortController();
const watch = process.argv.includes("--watch");
process.on("SIGTERM", () => interval.abort());
process.on("SIGINT", () => interval.abort());

try {
  do {
    try {
      const count = await expireReservations(pool);
      if (count || !watch) console.log(`Released ${count} expired order reservations`);
    } catch (error) {
      if (!watch) throw error;
      console.error("Could not release expired order reservations");
    }
    if (watch && !interval.signal.aborted) {
      await sleep(60000, undefined, { signal: interval.signal }).catch((error) => {
        if (error.name !== "AbortError") throw error;
      });
    }
  } while (watch && !interval.signal.aborted);
} finally {
  await pool.end();
}
