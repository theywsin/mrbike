import Link from "next/link";
import { requireCustomer, findCustomerTrackingOrder } from "@/server/customer";

export const metadata = { title: "پیگیری سفارش", robots: { index: false, follow: false } };

export default async function TrackOrderPage({ searchParams }) {
  const user = await requireCustomer();
  const values = await searchParams;
  const code = typeof values.code === "string" ? values.code.trim().slice(0, 36) : "";
  const order = code ? await findCustomerTrackingOrder(user.id, code) : null;
  return <>
    <h1 className="page-title">پیگیری سفارش</h1>
    <section className="account-panel">
      <form className="account-form" action="/account/orders/track">
        <label>شمارهٔ سفارش<input name="code" dir="ltr" maxLength={36} defaultValue={code} required /></label>
        <button className="button button-primary">جست‌وجو</button>
      </form>
      {order ? <Link className="button account-secondary" href={"/account/orders/" + order}>مشاهدهٔ وضعیت و تاریخچهٔ سفارش</Link> :
        code && <p role="status">سفارش یکتایی با این شماره در حساب شما پیدا نشد. شمارهٔ کامل را بررسی کنید.</p>}
    </section>
  </>;
}
