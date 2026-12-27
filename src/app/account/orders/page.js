import { Price } from "@/components/store-price";
import Link from "next/link";
import { customerOrders, requireCustomer } from "@/server/customer";
import { number } from "@/components/store-format";
import { orderDate, orderStatus } from "@/components/order-format";

export default async function OrdersPage({ searchParams }) {
  const user = await requireCustomer();
  const values = await searchParams;
  const page = Math.min(100000, Math.max(1, Number.parseInt(values.page, 10) || 1));
  const { orders, more } = await customerOrders(user.id, page);
  return <>
    <h1 className="page-title">سفارش‌های من</h1>
    <Link className="button account-secondary" href="/account/orders/track">پیگیری با شمارهٔ سفارش</Link>
    {!orders.length && <p className="empty-message">{page === 1 ? "هنوز سفارشی ثبت نکرده‌اید." : "سفارشی در این صفحه نیست."}</p>}
    <ul className="account-list">
      {orders.map((order) => <li key={order.id} className="account-panel order-row">
        <div><h2>{orderStatus(order.status)}</h2><p>{orderDate(order.created_at)} · <Price rial={order.total_irr} /></p></div>
        <Link className="button account-secondary" href={`/account/orders/${order.id}`}>جزئیات سفارش <bdi dir="ltr">{order.id.slice(0, 8)}</bdi></Link>
      </li>)}
    </ul>
    {(page > 1 || more) && <nav className="pagination" aria-label="صفحه‌بندی سفارش‌ها">
      {page > 1 && <Link href={`/account/orders?page=${page - 1}`}>قبلی</Link>}
      <span>صفحهٔ {number(page)}</span>
      {more && <Link href={`/account/orders?page=${page + 1}`}>بعدی</Link>}
    </nav>}
  </>;
}
