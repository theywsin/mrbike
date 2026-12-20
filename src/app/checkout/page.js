import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-client";
import { customerAddresses } from "@/server/customer";
import { cartContext } from "@/server/commerce/cart";
import { shippingOptions } from "@/server/commerce/checkout";
import { sandboxEnabled } from "@/server/commerce/payment";

export const metadata = { title: "تسویه‌حساب", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const { user } = await cartContext();
  if (!user) redirect("/login?next=checkout");
  const addresses = await customerAddresses(user.id);
  return <div className="store-container page-shell">
    <Link href="/cart" className="account-text-button">بازگشت به سبد</Link>
    <h1 className="page-title">تسویه‌حساب</h1>
    {!sandboxEnabled() ? <p className="empty-message">پرداخت در این محیط در دسترس نیست.</p> :
      addresses.length ? <><p className="preview-notice">پرداخت و تعرفهٔ ارسال آزمایشی‌اند.</p><CheckoutForm addresses={addresses} shippingOptions={shippingOptions} /></> :
        <div className="account-panel"><p>برای ادامه یک نشانی در حساب خود ثبت کنید.</p><Link className="button button-primary" href="/account/addresses?next=checkout">ثبت نشانی</Link></div>}
  </div>;
}
