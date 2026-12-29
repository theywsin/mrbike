import Image from "next/image";
import bike from "@/art/trail-bike.webp";
import "./login.css";
import Link from "next/link";
import { shippingOptions } from "@/server/commerce/billing";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "@/components/login-form";
import { customerFromHeaders, isUuid } from "@/server/customer";

export const dynamic = "force-dynamic";
export const metadata = { title: "ورود با موبایل", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }) {
  const { next, product, shipping, variant } = await searchParams;
  const target = isUuid(variant) ? `?variant=${variant}#product-title` : "#product-feedback";
  const productPath = typeof product === "string" && product.length <= 255 && /^[\p{L}\p{N}_-]+$/u.test(product)
    ? `/product/${encodeURIComponent(product)}${target}` : null;
  const option = shippingOptions.find(({ id }) => id === shipping);
  const checkout = option ? `/checkout?shipping=${option.id}` : "/checkout";
  const destination = next === "ride" ? "/ride" : next === "checkout" ? checkout : next === "admin" ? "/admin" : productPath ?? "/account";
  if (await customerFromHeaders(await headers())) redirect(destination);
  return <div className="store-container login-page">
    <section className="login-shell">
      <div className="login-fields">
        <Link className="login-back" href={next === "checkout" ? "/cart" : "/"}>
          <span aria-hidden="true">→</span> {next === "checkout" ? "بازگشت به سبد خرید" : "بازگشت به فروشگاه"}
        </Link>
        <LoginForm destination={destination} checkout={next === "checkout"} />
      </div>
      <div className="login-art" aria-hidden="true">
        <strong>هر مسیر، <span>یک ماجرا</span></strong>
        <span className="mobile-bike" />
        <Image src={bike} alt="" unoptimized loading="eager" />
      </div>
    </section>
  </div>;
}
