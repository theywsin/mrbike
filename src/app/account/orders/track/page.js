import { RideArt } from "@/components/ride-art";
import Link from "next/link";
import { requireCustomer, findCustomerTrackingOrder } from "@/server/customer";

export const metadata = { title: "پیگیری سفارش", robots: { index: false, follow: false } };

export default async function TrackOrderPage({ searchParams }) {
  const user = await requireCustomer();
  const values = await searchParams;
  const code = typeof values.code === "string" ? values.code.trim().slice(0, 36) : "";
  const order = code ? await findCustomerTrackingOrder(user.id, code) : null;
  return <>
    <Link className="account-text-button" href="/account/orders">بازگشت به سفارش‌ها</Link>
    <div className="customer-heading tracking-panel">
      <h1 className="page-title">پیگیری سفارش</h1>
      <RideArt name="truck" />
    </div>
    <section className="account-panel tracking-panel">
      <form className="account-form" action="/account/orders/track">
        <label>شمارهٔ سفارش<small>کد ۸ کاراکتری یا شمارهٔ کامل روی رسید را وارد کنید.</small><input name="code" autoCapitalize="none" spellCheck={false} dir="ltr" maxLength={36} defaultValue={code} required /></label>
        <button className="button button-primary">جست‌وجو</button>
      </form>
      {order ? <Link className="button account-secondary" href={"/account/orders/" + order}>مشاهدهٔ وضعیت و تاریخچهٔ سفارش</Link> :
        code && <p role="status">سفارش یکتایی با این شماره در حساب شما پیدا نشد. شمارهٔ کامل را بررسی کنید.</p>}
    </section>
  </>;
}
