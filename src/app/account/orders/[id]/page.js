import { customerReturns } from "@/server/returns";
import { returnKinds, returnStatuses } from "@/components/return-format";
import ReturnForm from "./return-form";
import { PaymentActions } from "@/components/checkout-client";
import { sandboxEnabled } from "@/server/commerce/payment";
import Link from "next/link";
import { notFound } from "next/navigation";
import { customerOrder, requireCustomer } from "@/server/customer";
import { orderDate, orderStatus, shipmentStatus } from "@/components/order-format";
import { number, priceDisplay } from "@/components/store-format";

export default async function OrderPage({ params }) {
  const user = await requireCustomer();
  const order = await customerOrder(user.id, (await params).id);
  if (!order) notFound();
  const returns = await customerReturns(user.id, order.id);
  const canRequest = order.status === "paid" && order.shipments.some((shipment) => shipment.status === "delivered")
    && !returns.some((entry) => ["pending", "approved", "completed"].includes(entry.status));
  const address = order.shipping_address;
  const addressText = [address.recipient, address.province, address.city, address.street_address].filter(Boolean).join("، ");
  return <>
    <Link className="account-text-button" href="/account/orders">بازگشت به سفارش‌ها</Link>
    <h1 className="page-title">جزئیات سفارش</h1>
    <div className="account-list">
      <section className="account-panel">
        <h2>{orderStatus(order.status)}</h2>
        <p>{orderDate(order.created_at)} · شمارهٔ سفارش <bdi dir="ltr">{order.id.slice(0, 8)}</bdi></p>
        {["paid", "refunded"].includes(order.status) &&
          <Link className="button account-secondary" href={`/account/orders/${order.id}/receipt`}>مشاهدهٔ رسید سفارش</Link>}
        {order.payment_review && <p className="account-error">نتیجهٔ پرداخت در انتظار بررسی است.</p>}
        {order.status === "pending" && order.due && <p>مهلت پرداخت پایان یافته است.</p>}
        {order.status === "pending" && !order.due && !order.payment_review && sandboxEnabled() &&
          <>{order.payment_failed && <p>تلاش قبلی موفق نبود. می‌توانید دوباره اقدام کنید.</p>}<PaymentActions orderId={order.id} /></>}
      </section>
      <section className="account-panel">
        <h2>اقلام سفارش</h2>
        <ul className="order-items">
          {order.items.map((item) => <li key={item.sku}><strong>{item.title}</strong> · {number(item.quantity)} عدد · {priceDisplay(item.unit_price_irr)}</li>)}
        </ul>
        <p>جمع کالاها {priceDisplay(order.subtotal_irr)}</p>
        {BigInt(order.discount_irr) > 0n && <p>تخفیف {priceDisplay(order.discount_irr)}</p>}
        <p>هزینهٔ ارسال {priceDisplay(order.shipping_irr)}</p>
        <p>مالیات {priceDisplay(order.tax_irr)}</p>
        <p><strong>مبلغ کل {priceDisplay(order.total_irr)}</strong></p>
      </section>
      <section className="account-panel">
        <h2>ارسال و پیگیری</h2>
        {addressText && <p>{addressText}</p>}
        {order.shipments.length ? <ul className="order-items">{order.shipments.map((entry, index) => <li key={index}>
          {entry.method} · {shipmentStatus(entry.status)}
          {entry.tracking_code && <p>کد رهگیری <bdi dir="ltr">{entry.tracking_code}</bdi></p>}
        </li>)}</ul> : <p>هنوز اطلاعات ارسالی ثبت نشده است.</p>}
      </section>
      {(canRequest || returns.length > 0) && <section className="account-panel">
        <h2>مرجوعی یا تعویض</h2>
        {returns.length > 0 && <ul className="order-items">
          {returns.map((entry) => <li key={entry.id} className="account-panel">
            <strong>{returnKinds[entry.kind]} · {returnStatuses[entry.status]}</strong>
            <p>{orderDate(entry.created_at)}</p>
            <p dir="auto">{entry.reason}</p>
            {entry.response && <p dir="auto">پاسخ فروشگاه: {entry.response}</p>}
            {entry.status === "pending" && <ReturnForm requestId={entry.id} />}
          </li>)}
        </ul>}
        {canRequest && <ReturnForm orderId={order.id} />}
      </section>}
    </div>
  </>;
}
