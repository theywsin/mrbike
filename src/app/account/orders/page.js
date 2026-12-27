import Link from "next/link";
import { customerOrders, requireCustomer } from "@/server/customer";
import { number } from "@/components/store-format";
import OrderList from "./order-list";

export default async function OrdersPage({ searchParams }) {
  const user = await requireCustomer();
  const values = await searchParams;
  const page = Math.min(100000, Math.max(1, Number.parseInt(values.page, 10) || 1));
  const status = ["pending", "paid"].includes(values.status) ? values.status : null;
  const { orders, more } = await customerOrders(user.id, page, status);
  const query = status ? `&status=${status}` : "";
  return <>
    <div className="customer-heading">
      <h1 className="page-title">سفارش‌های من</h1>
      <Link className="account-text-button" href="/account/orders/track">پیگیری با شمارهٔ سفارش</Link>
    </div>
    <nav className="order-filters" aria-label="فیلتر سفارش‌ها">
      {[[null,"همه"],["pending","در انتظار پرداخت"],["paid","پرداخت‌شده"]].map(([key,label]) =>
        <Link key={label} aria-current={status === key ? "page" : undefined} href={key ? `/account/orders?status=${key}` : "/account/orders"}>{label}</Link>)}
    </nav>
    {!orders.length && (page > 1 || status)
      ? <p className="empty-message">سفارشی در این بخش نیست. <Link href="/account/orders">همهٔ سفارش‌ها</Link></p>
      : <OrderList orders={orders} />}
    {(page > 1 || more) && <nav className="pagination" aria-label="صفحه‌بندی سفارش‌ها">
      {page > 1 && <Link href={`/account/orders?page=${page - 1}${query}`}>قبلی</Link>}
      <span>صفحهٔ {number(page)}</span>
      {more && <Link href={`/account/orders?page=${page + 1}${query}`}>بعدی</Link>}
    </nav>}
  </>;
}
