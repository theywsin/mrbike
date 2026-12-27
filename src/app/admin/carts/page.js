import { Price } from "@/components/store-price";
import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";
import { number } from "@/components/store-format";

const stamp = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran",
});

export default async function AdminCarts({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const filter = ["active", "abandoned"].includes(params.status) ? params.status : "abandoned";
  const page = Math.min(10000, Math.max(1, Number.parseInt(params.page, 10) || 1));
  const { rows } = await getDatabase().query(`
    SELECT c.id,c.last_activity_at,c.user_id,u.name,
      EXISTS (SELECT 1 FROM commerce.sms_preferences pref WHERE pref.user_id=c.user_id AND pref.reminders) AS reminder_opt_in,
      sum(i.quantity * v.price_irr::numeric)::text AS subtotal,
      json_agg(json_build_object('sku',v.sku,'title',p.title,'qty',i.quantity,'attributes',v.attributes)
        ORDER BY p.title,v.sku) AS items
    FROM commerce.carts c JOIN commerce.cart_items i ON i.cart_id=c.id
    JOIN commerce.variants v ON v.id=i.variant_id JOIN commerce.products p ON p.id=v.product_id
    LEFT JOIN public."user" u ON u.id=c.user_id
    WHERE (c.last_activity_at < now() - interval '24 hours') = $1
    GROUP BY c.id,u.name ORDER BY c.last_activity_at DESC,c.id LIMIT 26 OFFSET $2
  `, [filter === "abandoned", (page - 1) * 25]);
  return <>
    <h1 className="page-title">سبدهای خرید</h1>
    <p>سبد غیرخالی بعد از ۲۴ ساعت بدون تغییر اقلام، در فهرست سبدهای رهاشده قرار می‌گیرد.</p>
    <nav className="manager-period" aria-label="وضعیت سبد">
      <Link href="?status=abandoned" aria-current={filter === "abandoned" ? "page" : undefined}>رهاشده</Link>
      <Link href="?status=active" aria-current={filter === "active" ? "page" : undefined}>فعال</Link>
    </nav>
    {rows.length ? rows.slice(0, 25).map((cart) => <details className="account-panel admin-details" key={cart.id}>
      <summary>{cart.user_id ? cart.name || "مشتری واردشده" : "مهمان"} · {stamp.format(cart.last_activity_at)} · <Price rial={cart.subtotal} /></summary>
      <ul className="order-items">{cart.items.map((item) => <li key={item.sku}>
        {item.title} {Object.values(item.attributes).join(" / ")} · <bdi>{item.sku}</bdi> · {number(item.qty)} عدد
      </li>)}</ul>
      {filter === "abandoned" && cart.reminder_opt_in && <AdminForm entity="sms_reminder" fixed={{ id: cart.id }} label="افزودن یادآوری به صف پیامک" />}
    </details>) : <p className="empty-message">سبدی در این وضعیت وجود ندارد.</p>}
    {(page > 1 || rows.length > 25) && <nav className="pagination">
      {page > 1 && <Link href={"?status=" + filter + "&page=" + (page - 1)}>قبلی</Link>}
      {rows.length > 25 && <Link href={"?status=" + filter + "&page=" + (page + 1)}>بعدی</Link>}
    </nav>}
  </>;
}
