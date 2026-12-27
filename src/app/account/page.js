import { Price } from "@/components/store-price";
import Link from "next/link";
import { customerDashboard, requireCustomer } from "@/server/customer";
import { Icon } from "@/components/store-icon";
import { orderDate, orderStatus } from "@/components/order-format";
import { number } from "@/components/store-format";

const shortcuts = [
  ["/shop", "bike", "مشاهدهٔ فروشگاه"],
  ["/account/orders", "cart", "سفارش‌های من"],
  ["/guide", "headset", "راهنمای خرید"],
  ["/account/addresses", "pin", "نشانی‌های من"],
];

export default async function AccountPage() {
  const user = await requireCustomer();
  const { summary, orders } = await customerDashboard(user.id);
  const stats = [
    ["cart", "سفارش ثبت‌شده", summary.orders, "/account/orders"],
    ["clock", "در انتظار پرداخت", summary.pending, "/account/orders"],
    ["check", "سفارش پرداخت‌شده", summary.paid, "/account/orders"],
    ["pin", "نشانی ذخیره‌شده", summary.addresses, "/account/addresses"],
  ];

  return <div className="customer-overview">
    <header className="customer-hero">
      <div>
        <h1>مستر <span>بایک</span></h1>
        <p>دوچرخه، قطعات و تجهیزات دوچرخه‌سواری</p>
        <Link className="button button-primary" href="/shop">مشاهدهٔ فروشگاه <Icon name="arrow" size={18} /></Link>
      </div>
    </header>
    <div className="customer-stats">{stats.map(([icon, label, value, href]) => <Link key={label} href={href} className="customer-stat">
      <span className="customer-symbol"><Icon name={icon} /></span>
      <span><strong>{number(value)}</strong><small>{label}</small></span>
    </Link>)}</div>
    <div className="customer-middle">
      <section className="customer-card" aria-labelledby="latest-orders">
        <div className="customer-heading">
          <h2 id="latest-orders">آخرین سفارش‌ها</h2>
          <Link href="/account/orders">مشاهدهٔ همه ←</Link>
        </div>
        {orders.length ? <div className="customer-table"><table>
          <thead><tr>{["شماره سفارش", "تاریخ", "وضعیت", "مبلغ کل"].map((item) => <th key={item} scope="col">{item}</th>)}</tr></thead>
          <tbody>{orders.map((order) => <tr key={order.id}>
            <td data-label="شماره سفارش"><Link href={`/account/orders/${order.id}`}><bdi>{order.id.slice(0, 8)}</bdi></Link></td>
            <td data-label="تاریخ">{orderDate(order.created_at)}</td>
            <td data-label="وضعیت"><span className="customer-order-status" data-status={order.status}>{orderStatus(order.status)}</span></td>
            <td data-label="مبلغ کل"><Price rial={order.total_irr} /></td>
          </tr>)}</tbody>
        </table></div> : <p className="customer-no-orders">هنوز سفارشی ثبت نکرده‌اید.</p>}
      </section>
      <aside className="customer-discover">
        <h2>قطعات و تجهیزات دوچرخه</h2>
        <Link className="button account-secondary" href="/shop">مشاهدهٔ محصولات <Icon name="arrow" size={16} /></Link>
      </aside>
    </div>
    <section aria-labelledby="shortcuts">
      <div className="customer-heading"><h2 id="shortcuts">دسترسی سریع</h2></div>
      <div className="customer-shortcuts">{shortcuts.map(([href, icon, text]) => <Link key={href} href={href}>
        <span className="customer-symbol"><Icon name={icon} size={27} /></span>{text}
      </Link>)}</div>
    </section>
  </div>;
}
