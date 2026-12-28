import Link from "next/link";
import { shippingOptions } from "@/server/commerce/billing";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "@/components/login-form";
import { customerFromHeaders } from "@/server/customer";

export const dynamic = "force-dynamic";
export const metadata = { title: "ورود با موبایل", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }) {
  const { next, product, shipping } = await searchParams;
  const productPath = typeof product === "string" && product.length <= 255 && /^[\p{L}\p{N}_-]+$/u.test(product)
    ? `/product/${encodeURIComponent(product)}#product-feedback` : null;
  const option = shippingOptions.find(({ id }) => id === shipping);
  const checkout = option ? `/checkout?shipping=${option.id}` : "/checkout";
  const destination = next === "ride" ? "/ride" : next === "checkout" ? checkout : next === "admin" ? "/admin" : productPath ?? "/account";
  if (await customerFromHeaders(await headers())) redirect(destination);
  return <div className="store-container page-shell">
    <section className="login-card otp-card">
      {next === "checkout" && <Link className="back-to-cart" href="/cart">بازگشت به سبد خرید</Link>}
      <h1 className="page-title">{next === "checkout" ? "ورود برای ادامهٔ خرید" : "ورود با موبایل"}</h1>
      <p className="account-intro">برای ورود یا ساخت حساب، شمارهٔ موبایل خود را وارد کنید.</p>
      <LoginForm destination={destination} />
    </section>
  </div>;
}
