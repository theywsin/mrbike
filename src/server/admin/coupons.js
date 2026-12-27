import "server-only";
import { persianToIso } from "../persian-date.mjs";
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
  const startPersian = text(input.starts_at_jalali, 10, true);
  const start = startPersian ? persianToIso(startPersian) : input.starts_at ? text(input.starts_at, 10) : null;
  if (startPersian && !start) invalid();
  const endPersian = text(input.ends_at_jalali, 10, true);
  const end = endPersian ? persianToIso(endPersian) : input.ends_at ? text(input.ends_at, 10) : null;
  if (endPersian && !end) invalid();
  if ([start, end].some((day) => day && !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day))) invalid();
  if (start && end && end < start) invalid();
  try {
    await getDatabase().query(`
      INSERT INTO commerce.coupons (code,kind,value,minimum_irr,ends_at,active,starts_at)
      VALUES ($1,$2,$3,$4,($5::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran',$6,
        coalesce($7::date::timestamp AT TIME ZONE 'Asia/Tehran',
          (SELECT starts_at FROM commerce.coupons WHERE code=$1), now()))
      ON CONFLICT (code) DO UPDATE SET kind=excluded.kind, value=excluded.value,
        minimum_irr=excluded.minimum_irr, ends_at=excluded.ends_at, active=excluded.active,
        starts_at=CASE WHEN $7::date IS NULL THEN commerce.coupons.starts_at ELSE excluded.starts_at END
    `, [code, input.kind, value, minimum, end, bool(input.active), start]);
  } catch (error) {
    if (["22007", "22008", "23514"].includes(error.code)) invalid();
    throw error;
  }
}
