import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";
import { fulfillmentLabels, orderDate, shipmentStatus } from "@/components/order-format";

const statuses = ["preparing", "shipped", "delivered", "returned"];

export default async function ShipmentsAdmin({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const status = statuses.includes(params.status) ? params.status : "preparing";
  const page = Math.min(10000, Math.max(1, Number.parseInt(params.page, 10) || 1));
  const q = typeof params.q === "string" ? params.q.replaceAll("\0", "").trim().slice(0, 100) : "";
  const { rows } = await getDatabase().query(`
    SELECT o.id,o.created_at,o.fulfillment_stage,o.shipping_address->>'recipient' AS recipient,
      coalesce(s.method,o.shipping_method) AS method,s.tracking_code,s.status
    FROM commerce.orders o LEFT JOIN LATERAL (
      SELECT status, method, tracking_code FROM commerce.shipments WHERE order_id=o.id
      ORDER BY shipped_at DESC NULLS LAST,id DESC LIMIT 1
    ) s ON true
    WHERE o.status IN ('paid','refunded') AND
      CASE WHEN $1='preparing' THEN o.status='paid' AND coalesce(s.status,'pending')='pending' ELSE s.status=$1 END
      AND ($2='' OR strpos(lower(concat_ws(' ',o.id::text,o.shipping_address->>'recipient',s.tracking_code)),lower($2))>0)
    ORDER BY o.created_at DESC,o.id LIMIT 26 OFFSET $3
  `, [status, q, (page - 1) * 25]);
  const href = (next) => "?" + new URLSearchParams({ status, q, page: String(next) });
  return <>
    <h1 className="page-title">مدیریت مرسوله‌ها</h1>
    <form className="account-form admin-filters" action="/admin/shipments">
      <label>شماره سفارش، گیرنده یا کد رهگیری<input name="q" defaultValue={q} maxLength={100} /></label>
      <label>وضعیت<select name="status" defaultValue={status}>
        {statuses.map((item) => <option key={item} value={item}>{item === "preparing" ? "در انتظار ارسال" : shipmentStatus(item)}</option>)}
      </select></label>
      <button className="button account-secondary">جست‌وجو</button>
    </form>
    {rows.length ? <ul className="admin-records">{rows.slice(0, 25).map((order) => <li key={order.id}>
      <div><strong>{order.recipient || "گیرندهٔ سفارش"}</strong>
        <p>{order.method} · {order.status === "pending" || !order.status ? fulfillmentLabels[order.fulfillment_stage] || "در انتظار آماده‌سازی" : shipmentStatus(order.status)}</p>
        <p>{orderDate(order.created_at)} · <bdi>{order.tracking_code || order.id.slice(0, 8)}</bdi></p>
      </div>
      <div className="account-actions"><Link href={"/admin/orders/" + order.id}>جزئیات</Link>
        <Link className="button account-secondary" href={"/admin/orders/" + order.id + "/label"}>برچسب</Link></div>
    </li>)}</ul> : <p className="empty-message">مرسوله‌ای پیدا نشد.</p>}
    {(page > 1 || rows.length > 25) && <nav className="pagination">
      {page > 1 && <Link href={href(page - 1)}>قبلی</Link>}
      {rows.length > 25 && <Link href={href(page + 1)}>بعدی</Link>}
    </nav>}
  </>;
}
