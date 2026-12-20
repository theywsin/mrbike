import Link from "next/link";
import StoreTheme from "@/components/store-theme";
import AdminLoginForm from "./form";
import "./login.css";

export const metadata = { title: "ورود مدیر", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return <div className="manager-login">
    <section className="manager-login-main" aria-labelledby="manager-login-title">
      <header className="manager-login-header">
        <Link href="/">بازگشت به فروشگاه ↗</Link>
        <StoreTheme />
      </header>
      <div className="manager-login-content">
        <span className="manager-login-mark" dir="ltr">MR<span>BIKE</span></span>
        <h1 id="manager-login-title">خوش آمدید</h1>
        <p>با حساب مدیر وارد پنل مستربایک شوید.</p>
        <AdminLoginForm />
      </div>
    </section>
    <aside className="manager-login-brand">
      <div>
        <p>مستربایک</p>
        <h2>مدیریت فروشگاه</h2>
        <span>محصولات، موجودی و سفارش‌ها در یک پنل.</span>
      </div>
    </aside>
  </div>;
}
