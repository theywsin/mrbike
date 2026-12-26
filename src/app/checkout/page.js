import Link from "next/link";
import { redirect } from "next/navigation";
import { AddressManager } from "@/components/customer-actions";
import { CheckoutForm } from "@/components/checkout-client";
import { customerAddresses } from "@/server/customer";
import { cartContext } from "@/server/commerce/cart";
import { shippingOptions } from "@/server/commerce/checkout";
import { sandboxEnabled } from "@/server/commerce/payment";

export const metadata = { title: "تسویه‌حساب", robots: { index: false, follow: false } };

export default async function CheckoutPage({ searchParams }) {
  const { user } = await cartContext();
  const { shipping } = await searchParams;
  const initialShipping = shippingOptions.find(({ id }) => id === shipping)?.id;
  if (!user) redirect(initialShipping ? `/login?next=checkout&shipping=${initialShipping}` : "/login?next=checkout");
  const addresses = await customerAddresses(user.id);
  return <div className="store-container page-shell">
    <Link href="/cart" className="account-text-button">بازگشت به سبد</Link>
    <h1 className="page-title">تسویه‌حساب</h1>
    {!sandboxEnabled() ? <p className="empty-message">پرداخت در این محیط در دسترس نیست.</p> :
      addresses.length ? <><p className="preview-notice">پرداخت و تعرفهٔ ارسال آزمایشی‌اند.</p><CheckoutForm addresses={addresses} shippingOptions={shippingOptions} initialShipping={initialShipping} /></> :
        <section className="account-panel first-address">
          <h2>نشانی سفارش</h2>
          <p>این نشانی برای خریدهای بعدی هم در حسابتان ذخیره می‌شود.</p>
          <AddressManager addresses={addresses} firstCheckoutPhone={user.phone} shipping={initialShipping} />
        </section>}
  </div>;
}
