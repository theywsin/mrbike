import { headers } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "@/components/login-form";
import { customerFromHeaders } from "@/server/customer";

export const dynamic = "force-dynamic";
export const metadata = { title: "ورود با موبایل", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }) {
  const next = (await searchParams).next;
  const destination = next === "checkout" ? "/checkout" : next === "admin" ? "/admin" : "/account";
  if (await customerFromHeaders(await headers())) redirect(destination);
  return <div className="store-container page-shell">
    <section className="login-card otp-card">
      <h1 className="page-title">ورود با موبایل</h1>
      <p className="account-intro">برای ورود یا ساخت حساب، شمارهٔ موبایل خود را وارد کنید.</p>
      <LoginForm destination={destination} />
    </section>
  </div>;
}
