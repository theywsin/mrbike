import { Price } from "@/components/store-price";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { orderList, orderStates } from "@/server/admin/orders";
import { orderDate, orderStatus } from "@/components/order-format";

export default async function OrdersAdmin({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.replaceAll("\0", "").trim().slice(0, 100) : "";
  const status = orderStates.includes(params.status) ? params.status : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page, 10) || 1));
  const result = await orderList(q, status, page);
  const url = (next) => `/admin/orders?${new URLSearchParams({ q, status, page: String(next) })}`;
  return <>
    <h1 className="page-title">مدیریت سفارش‌ها</h1>
    <section className="account-panel">
      <form className="account-form admin-filters" action="/admin/orders">
        <label>شماره سفارش یا نام گیرنده<input name="q" defaultValue={q} maxLength={100} /></label>
        <label>وضعیت<select name="status" defaultValue={status}>
          <option value="">همه وضعیت‌ها</option>
          {orderStates.map((state) => <option value={state} key={state}>{orderStatus(state)}</option>)}
        </select></label>
        <button className="button account-secondary">جست‌وجو</button>
      </form>
      <ul className="admin-records">{result.rows.map((order) => <li key={order.id}>
        <div>
          <strong><bdi>{order.id.slice(0, 8)}</bdi> · {order.recipient || "سفارش مشتری"}</strong>
          <p>{orderStatus(order.status)} · <Price rial={order.total_irr} /> · {orderDate(order.created_at)}</p>
          {order.review && <p className="account-error">پرداخت نیازمند بررسی</p>}
        </div>
        <Link className="button account-secondary" href={`/admin/orders/${order.id}`}>جزئیات</Link>
      </li>)}</ul>
      {!result.rows.length && <p className="empty-message">سفارشی یافت نشد.</p>}
      {(page > 1 || result.more) && <nav className="pagination" aria-label="صفحات سفارش‌ها">
        {page > 1 && <Link href={url(page - 1)}>قبلی</Link>}{result.more && <Link href={url(page + 1)}>بعدی</Link>}
      </nav>}
    </section>
  </>;
}
