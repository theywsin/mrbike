import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Pool } from "pg";

let gatePool;

function getGatePool() {
  if (!gatePool) {
    // Use a separate pool so a held serialization lock cannot starve Better Auth queries.
    // Single-connection local databases need a separate store while the gate holds a transaction.
    gatePool = new Pool({
      connectionString: process.env.AUTH_LIMITS_DATABASE_URL || process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 2500,
    });
    gatePool.on("error", () => console.error("Authentication rate-limit connection failed"));
  }
  return gatePool;
}

function requestIp(headers) {
  const realIp = process.env.AUTH_TRUST_PROXY === "1" ? headers.get("x-real-ip") : null;
  return realIp && isIP(realIp) ? realIp : "unattributed";
}

async function debit(client, scope, subject, max, seconds) {
  const digest = createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(subject).digest("hex");
  const result = await client.query(`
    INSERT INTO commerce.auth_limits AS limits (key, hits, expires_at)
    VALUES ($1, 1, now() + make_interval(secs => $3))
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN limits.expires_at <= now() THEN 1 ELSE limits.hits + 1 END,
      expires_at = CASE WHEN limits.expires_at <= now() THEN excluded.expires_at ELSE limits.expires_at END
    WHERE limits.expires_at <= now() OR limits.hits < $2
    RETURNING key
  `, [`${scope}:${digest}`, max, seconds]);
  if (result.rowCount) return 0;
  const { rows } = await client.query(
    "SELECT greatest(1, ceil(extract(epoch FROM expires_at - now())))::int AS seconds FROM commerce.auth_limits WHERE key = $1",
    [`${scope}:${digest}`],
  );
  return rows[0]?.seconds ?? 1;
}

export async function withOtpGate(operation, phone, headers, run) {
  const client = await getGatePool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '2s'");
    const { rows } = await client.query(
      "SELECT pg_try_advisory_xact_lock(hashtextextended($1, 4012)) AS acquired",
      [phone],
    );
    let retryAfter = rows[0].acquired ? 0 : 1;
    if (!retryAfter) {
      const sending = operation === "send";
      const ip = requestIp(headers);
      const limits = operation === "admin"
        ? [["admin-ip", ip, 30, 900], ["admin-user", phone, 8, 900]]
        : sending
        ? [["send-ip", ip, 20, 600], ["send-phone", phone, 5, 3600], ["send-cooldown", phone, 1, 60]]
        : [["verify-ip", ip, 60, 900], ["verify-phone", phone, 12, 900]];
      // Roll back preliminary counters when a later gate rejects the request.
      await client.query("SAVEPOINT otp_counters");
      for (const limit of limits) {
        retryAfter = await debit(client, ...limit);
        if (retryAfter) {
          await client.query("ROLLBACK TO SAVEPOINT otp_counters");
          break;
        }
      }
    }
    const result = retryAfter ? { retryAfter } : { response: await run() };
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "55P03") return { retryAfter: 2 };
    throw error;
  } finally {
    client.release();
  }
}
