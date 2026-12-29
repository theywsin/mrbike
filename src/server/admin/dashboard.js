import "server-only";
import { getDatabase } from "@/server/db";

export async function dashboard(days) {
  const db = getDatabase();
  const [summary, trend, recent] = await Promise.all([
    db.query(`SELECT
      (SELECT coalesce(sum(amount_irr), 0) FROM commerce.payments WHERE status = 'paid'
        AND coalesce(paid_at, created_at) >= date_trunc('day', now(), 'Asia/Tehran') - ($1::int - 1) * interval '1 day') AS sales,
      (SELECT count(*) FROM commerce.orders WHERE status = 'pending') AS pending,
      (SELECT count(*) FROM commerce.orders o WHERE o.status = 'paid' AND NOT EXISTS
        (SELECT 1 FROM commerce.shipments s WHERE s.order_id = o.id AND s.status IN ('shipped','delivered','returned'))) AS shipping,
      (SELECT count(*) FROM commerce.inventory i JOIN commerce.variants v ON v.id = i.variant_id
       JOIN commerce.products p ON p.id = v.product_id
       WHERE v.active AND p.active AND i.on_hand - i.reserved <= 3) AS low`, [days]),
    db.query(`WITH calendar AS (
      SELECT (now() AT TIME ZONE 'Asia/Tehran')::date - n AS day FROM generate_series(0, $1::int - 1) n
    ), totals AS (
      SELECT (coalesce(paid_at, created_at) AT TIME ZONE 'Asia/Tehran')::date AS day, sum(amount_irr) AS amount
      FROM commerce.payments WHERE status = 'paid' AND coalesce(paid_at, created_at) >=
        date_trunc('day', now(), 'Asia/Tehran') - ($1::int - 1) * interval '1 day' GROUP BY 1
    )
    SELECT calendar.day::text, coalesce(amount, 0) AS amount FROM calendar LEFT JOIN totals USING(day) ORDER BY day`, [days]),
    db.query(`SELECT id, status, total_irr, created_at, shipping_address->>'recipient' AS recipient
      FROM commerce.orders ORDER BY created_at DESC, id DESC LIMIT 8`),
  ]);
  return { summary: summary.rows[0], trend: trend.rows, recent: recent.rows };
}

export const operations = {
  inventory: {
    title: "موجودی کالا",
    columns: ["محصول", "شناسه کالا", "موجودی", "رزرو", "قابل فروش"],
    query: `SELECT v.id, p.id AS target, p.title, v.sku, i.on_hand, i.reserved, i.on_hand - i.reserved AS available
      FROM commerce.inventory i JOIN commerce.variants v ON v.id = i.variant_id
      JOIN commerce.products p ON p.id = v.product_id
      WHERE strpos(lower(p.title || ' ' || v.sku), lower($1)) > 0
      ORDER BY available, v.sku LIMIT 26 OFFSET $2`,
  },
  customers: {
    title: "مشتریان",
    columns: ["نام", "موبایل", "تعداد سفارش", "تاریخ عضویت"],
    query: `SELECT u.id, u.name, u."phoneNumber" AS phone, u."createdAt" AS joined,
      (SELECT count(*) FROM commerce.orders o WHERE o.user_id = u.id) AS orders
      FROM public."user" u WHERE u."phoneNumberVerified" IS TRUE
      AND strpos(lower(concat_ws(' ', u.name, u."phoneNumber", regexp_replace(u."phoneNumber", '^[+]98', '0'))), lower($1)) > 0
      ORDER BY u."createdAt" DESC, u.id LIMIT 26 OFFSET $2`,
  },
  payments: {
    title: "پرداخت‌ها",
    columns: ["درگاه", "مبلغ", "وضعیت", "شماره مرجع", "تاریخ"],
    query: `SELECT id, order_id AS target, provider, amount_irr, status, reference, created_at
      FROM commerce.payments WHERE strpos(lower(concat_ws(' ', provider, status, reference, order_id)), lower($1)) > 0
      ORDER BY created_at DESC, id DESC LIMIT 26 OFFSET $2`,
  },
  activity: {
    title: "گزارش فعالیت مدیران",
    columns: ["مدیر", "بخش", "عملیات", "شناسه رکورد", "تاریخ"],
    query: `SELECT a.id, u.name, a.entity, a.action, a.entity_id, a.created_at
      FROM commerce.admin_audit a LEFT JOIN public."user" u ON u.id = a.actor_id
      WHERE strpos(lower(concat_ws(' ', u.name, a.entity, a.action, a.entity_id)), lower($1)) > 0
      ORDER BY a.created_at DESC, a.id DESC LIMIT 26 OFFSET $2`,
  },
};

export async function operationRows(config, search, page) {
  const { rows } = await getDatabase().query(config.query, [search, (page - 1) * 25]);
  return { rows: rows.slice(0, 25), more: rows.length > 25 };
}
