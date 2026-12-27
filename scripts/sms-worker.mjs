import { Pool } from "pg";
import { dispatchSms } from "../src/server/commerce/sms-outbox.mjs";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  for (let count = 0; count < 30; count += 1) {
    const result = await dispatchSms(pool);
    if (result === "empty") break;
    if (result === "unconfigured") {
      console.error("SMS transport is unconfigured");
      process.exitCode = 1;
      break;
    }
    console.log("SMS job:", result);
  }
} finally {
  await pool.end();
}
