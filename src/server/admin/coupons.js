import "server-only";
import { getDatabase } from "@/server/db";
import { couponPattern } from "@/server/commerce/billing";
import { bool, integer, invalid, text } from "./fields";

export async function saveCoupon(_actor, input) {
  const code = text(input.code, 32).toUpperCase();
  if (!couponPattern.test(code) || !["fixed", "percent"].includes(input.kind)) invalid();
  const max = 9223372036854775807n;
  const value = integer(input.value, input.kind === "percent" ? 100n : max);
  if (value === "0") invalid();
  const minimum = integer(input.minimum_irr, max);
  const end = input.ends_at ? text(input.ends_at, 10) : null;
  if (end && !/^\d{4}-\d{2}-\d{2}$/.test(end)) invalid();
  try {
    await getDatabase().query(`
      INSERT INTO commerce.coupons (code,kind,value,minimum_irr,ends_at,active)
      VALUES ($1,$2,$3,$4,($5::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran',$6)
      ON CONFLICT (code) DO UPDATE SET kind=excluded.kind, value=excluded.value,
        minimum_irr=excluded.minimum_irr, ends_at=excluded.ends_at, active=excluded.active
    `, [code, input.kind, value, minimum, end, bool(input.active)]);
  } catch (error) {
    if (["22007", "22008", "23514"].includes(error.code)) invalid();
    throw error;
  }
}
