import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/server/customer";
import { sandboxPage } from "@/server/commerce/payment";
import { PaymentActions } from "@/components/checkout-client";
import { priceDisplay } from "@/components/store-format";

export const metadata = { title: "درگاه آزمایشی", robots: { index: false, follow: false } };

export default async function SandboxPage({ params }) {
  const user = await requireCustomer();
  const receipt = await sandboxPage((await params).authority, user.id);
  if (!receipt) notFound();
  return <div className="store-container page-shell">
    <section className="login-card">
      <h1 className="page-title">درگاه آزمایشی</h1>
      <p className="account-intro">برای این پرداخت مبلغی دریافت نمی‌شود.</p>
      <p><strong>{priceDisplay(receipt.amount_irr)}</strong></p>
      {receipt.outcome === "pending" && receipt.status === "pending" ?
        <PaymentActions sandboxAuthority={receipt.authority} /> :
        <Link className="button account-secondary" href={`/api/payment/callback?authority=${receipt.authority}`}>مشاهدهٔ نتیجه</Link>}
    </section>
  </div>;
}
