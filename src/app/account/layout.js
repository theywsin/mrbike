import { requireCustomer } from "@/server/customer";
import { LogoutButton } from "@/components/customer-actions";
import CustomerNavigation from "@/components/customer-navigation";
import { Icon } from "@/components/store-icon";
import { localPhone } from "@/components/phone";
import "./dashboard.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "حساب مشتری", robots: { index: false, follow: false } };

export default async function AccountLayout({ children }) {
  const user = await requireCustomer();
  return <div className="store-container page-shell customer-dashboard">
    <aside className="customer-sidebar">
      <div className="customer-identity">
        <span><Icon name="user" size={28} /></span>
        <strong>حساب مستربایک</strong>
        <bdi dir="ltr">{localPhone(user.phone)}</bdi>
      </div>
      <CustomerNavigation admin={user.role === "admin"} />
      <div className="customer-logout"><LogoutButton /></div>
      <div className="customer-sidebar-art" aria-hidden="true" />
    </aside>
    <div className="customer-main">{children}</div>
  </div>;
}
