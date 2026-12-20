import StoreTheme from "@/components/store-theme";
import Link from "next/link";
import AdminLoginForm from "../admin-login/form";
import AdminNavigation from "@/components/admin-navigation";
import { requireAdmin } from "@/server/admin/access";
import "./manager.css";

export const metadata = { title: "پنل مدیریت", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }) {
  await requireAdmin();
  return <div className="manager store-container">
    <aside className="manager-side">
      <Link href="/admin" className="manager-brand"><b dir="ltr">MR<span>BIKE</span></b><small>مدیریت فروشگاه</small></Link>
      <AdminNavigation />
    </aside>
    <div className="manager-body">
      <header className="manager-top">
        <Link href="/">مشاهدهٔ فروشگاه ↗</Link>
        <div className="manager-actions"><StoreTheme /><AdminLoginForm logout /></div>
      </header>
      <div className="admin-shell">{children}</div>
    </div>
  </div>;
}
