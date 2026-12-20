import { Pool } from "pg";
import { normalizePhone } from "../src/components/phone.js";

const phone = normalizePhone(process.argv[2]);
if (!phone || !process.env.DATABASE_URL) throw new Error("Usage: npm run admin:grant -- <verified mobile>");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const result = await pool.query(`
    INSERT INTO commerce.customer_roles (user_id, role)
    SELECT id, 'admin' FROM public."user" WHERE "phoneNumber"=$1 AND "phoneNumberVerified" IS TRUE
    ON CONFLICT (user_id) DO UPDATE SET role='admin'
  `, [phone]);
  if (!result.rowCount) throw new Error("No verified customer account matches that mobile number");
  console.log("Administrator role assigned");
} finally {
  await pool.end();
}
