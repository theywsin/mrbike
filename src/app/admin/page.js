import { Price } from "@/components/store-price";
import { storeContent } from "@/server/store-content";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { dashboard } from "@/server/admin/dashboard";
import { orderDate, orderStatus } from "@/components/order-format";
import { priceDisplay } from "@/components/store-format";

const number = new Intl.NumberFormat("fa-IR");
const dayFormat = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", timeZone: "UTC" });

export default async function AdminPage({ searchParams }) {
  await requireAdmin();
  const { currency } = await storeContent();
  const days = (await searchParams).days === "30" ? 30 : 7;
  const { summary, trend, recent } = await dashboard(days);
  const max = Math.max(1, ...trend.map(({ amount }) => Number(amount)));
  const cards = [
    ["فروش دوره", priceDisplay(summary.sales, currency), "/admin/operations/payments", "▣"],
    ["در انتظار پرداخت", number.format(summary.pending), "/admin/orders?status=pending", "◷"],
    ["در انتظار ارسال", number.format(summary.shipping), "/admin/orders?status=paid", "▤"],
    ["گونه‌های کم‌موجود", number.format(summary.low), "/admin/operations/inventory", "◇"],
  ];

  return <>
    <div className="manager-heading">
      <h1 className="page-title">نمای کلی فروشگاه</h1>
      <nav className="manager-period" aria-label="بازه گزارش">
        {[7, 30].map((period) => <Link key={period} href={`/admin?days=${period}`} aria-current={period === days ? "true" : undefined}>{number.format(period)} روز</Link>)}
      </nav>
    </div>
    <div className="manager-stats">{cards.map(([label, value, href, icon]) => <Link href={href} className="manager-card" key={label}>
      <span>{label}<i aria-hidden="true">{icon}</i></span><strong>{value}</strong>
    </Link>)}</div>
    <section className="manager-card">
      <h2>فروش روزانه</h2>
      <ol className="manager-chart" role="list">
        {trend.map(({ day, amount }, index) => {
          const label = dayFormat.format(new Date(day));
          return <li key={day} aria-label={`${label}: ${priceDisplay(amount, currency)}`} title={`${label} · ${priceDisplay(amount, currency)}`}>
            <span className="manager-bar" style={{ "--bar-height": `${Number(amount) / max * 100}%` }} />
            <small>{days === 7 || index % 5 === 0 || index === trend.length - 1 ? label : ""}</small>
          </li>;
        })}
      </ol>
    </section>
    <section className="manager-card">
      <div className="manager-heading"><h2>آخرین سفارش‌ها</h2><Link href="/admin/orders">همه سفارش‌ها ←</Link></div>
      {recent.length ? <div className="manager-table"><table>
        <thead><tr>{["سفارش", "گیرنده", "وضعیت", "مبلغ", "تاریخ"].map((item) => <th key={item}>{item}</th>)}</tr></thead>
        <tbody>{recent.map((order) => <tr key={order.id}>
          <td data-label="سفارش"><Link href={`/admin/orders/${order.id}`}><bdi>{order.id.slice(0, 8)}</bdi></Link></td>
          <td data-label="گیرنده">{order.recipient || "مشتری"}</td><td data-label="وضعیت">{orderStatus(order.status)}</td>
          <td data-label="مبلغ"><Price rial={order.total_irr} /></td><td data-label="تاریخ">{orderDate(order.created_at)}</td>
        </tr>)}</tbody>
      </table></div> : <p className="empty-message">هنوز سفارشی ثبت نشده است.</p>}
    </section>
  </>;
}
