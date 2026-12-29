import PurchaseSteps from "@/components/purchase-steps";
import { redirect } from "next/navigation";
import { AddressManager } from "@/components/customer-actions";
import { CheckoutForm } from "@/components/checkout-client";
import { customerAddresses } from "@/server/customer";
import { cartContext, hasCartItems } from "@/server/commerce/cart";
import { activeGateway, operationsSettings } from "@/server/commerce/operations";

export const metadata = { title: "تسویه‌حساب", robots: { index: false, follow: false } };

export default async function CheckoutPage({ searchParams }) {
  const context = await cartContext();
  const { user } = context;
  const { shipping } = await searchParams;
  const settings = await operationsSettings();
  const { methods: shippingOptions, enabled } = settings;
  const provider = activeGateway(settings);
  const initialShipping = shippingOptions.find(({ id }) => id === shipping)?.id;
  if (!user) redirect(initialShipping ? `/login?next=checkout&shipping=${initialShipping}` : "/login?next=checkout");
  if (!await hasCartItems(context)) redirect("/cart");
  const addresses = await customerAddresses(user.id);
  return <div className="store-container page-shell checkout-page">
    <h1 className="page-title">تسویه‌حساب</h1>
    {(!provider || !enabled || !shippingOptions.length || !addresses.length) && <PurchaseSteps current={2} />}
    {!provider || !enabled || !shippingOptions.length ? <p className="empty-message">پرداخت در این محیط در دسترس نیست.</p> :
      addresses.length ? <CheckoutForm sandbox={provider === "sandbox"} addresses={addresses} shippingOptions={shippingOptions} initialShipping={initialShipping} /> :
        <section className="account-panel first-address">
          <h2>نشانی سفارش</h2>
          <p>این نشانی برای خریدهای بعدی هم در حسابتان ذخیره می‌شود.</p>
          <AddressManager addresses={addresses} firstCheckoutPhone={user.phone} shipping={initialShipping} />
        </section>}
  </div>;
}
