import Link from "next/link";
import { customerDashboard, requireCustomer } from "@/server/customer";
import { Icon } from "@/components/store-icon";
import { number } from "@/components/store-format";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import RideBanner from "@/components/ride-banner";
import OrderList from "./orders/order-list";

export default async function AccountPage() {
  const user = await requireCustomer();
  const { summary, orders } = await customerDashboard(user.id);
  const stats = [
    ["cart", "همهٔ سفارش‌ها", summary.orders, "/account/orders"],
    ["clock", "در انتظار پرداخت", summary.pending, "/account/orders?status=pending"],
    ["check", "پرداخت‌شده", summary.paid, "/account/orders?status=paid"],
    ["pin", "نشانی‌ها", summary.addresses, "/account/addresses"],
  ];

  return <div className="customer-overview">
    <header className="customer-hero">
      <h1>حساب کاربری من</h1>
      <Link className="button" href="/account/orders/track"><Icon name="search" size={18} /> پیگیری سفارش</Link>
    </header>
    <div className="customer-stats">{stats.map(([icon, label, value, href]) =>
      <Link key={label} href={href} className="customer-stat">
        <span className="customer-symbol"><Icon name={icon} size={20} /></span>
        <strong>{number(value)}</strong><small>{label}</small>
      </Link>)}</div>
    <Card aria-labelledby="latest-orders">
      <CardHeader>
        <CardTitle id="latest-orders">آخرین سفارش‌ها</CardTitle>
        <Link className="account-text-button" href="/account/orders">مشاهدهٔ همه <Icon name="chevron" size={16} /></Link>
      </CardHeader>
      <CardContent><OrderList orders={orders} /></CardContent>
    </Card>
    <div className="customer-shortcuts">
      <Link href="/account/addresses"><Icon name="pin" />مدیریت نشانی‌ها</Link>
      <Link href="/account/profile"><Icon name="user" />ویرایش پروفایل</Link>
      <Link href="/guide"><Icon name="headset" />راهنمای خرید</Link>
    </div>
    <RideBanner best={summary.best} />
  </div>;
}
