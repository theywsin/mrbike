import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { adminEmail } from "../src/server/auth/admin-identity.mjs";

const email = adminEmail(process.argv[2]);
if (!email || !process.env.DATABASE_URL) throw new Error("Usage: npm run admin:password -- <username> (password via stdin)");
if (process.stdin.isTTY) throw new Error("Provide the password via stdin, using a hidden prompt");
const chunks = [];
let length = 0;
for await (const chunk of process.stdin) {
  length += chunk.length;
  if (length > 514) throw new Error("Password is too long");
  chunks.push(chunk);
}
const password = Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
if (password.length < 12 || password.length > 128) throw new Error("Use 12 to 128 characters");

const hash = await hashPassword(password);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  const { rows: [user] } = await client.query(`
    INSERT INTO public."user" (id, name, email)
    VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE SET "updatedAt" = now()
    RETURNING id
  `, [randomUUID(), process.argv[2].trim().toLowerCase(), email]);
  await client.query(`
    INSERT INTO public.account (id, "userId", "accountId", "providerId", password)
    VALUES ($1, $2, $2, 'credential', $3)
    ON CONFLICT ("providerId", "accountId") DO UPDATE SET password = excluded.password, "updatedAt" = now()
  `, [randomUUID(), user.id, hash]);
  await client.query(`
    INSERT INTO commerce.customer_roles (user_id, role) VALUES ($1, 'admin')
    ON CONFLICT (user_id) DO UPDATE SET role = 'admin'
  `, [user.id]);
  await client.query('DELETE FROM public.session WHERE "userId" = $1', [user.id]);
  await client.query("COMMIT");
  console.log("Administrator credentials saved");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
