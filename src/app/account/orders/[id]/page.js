import { Price } from "@/components/store-price";
import { customerReturns } from "@/server/returns";
import { returnKinds, returnStatuses } from "@/components/return-format";
import ReturnForm from "./return-form";
import { PaymentActions } from "@/components/checkout-client";
import Link from "next/link";
import { activeGateway, operationsSettings } from "@/server/commerce/operations";
import OrderVariant from "@/components/order-variant";
import { notFound } from "next/navigation";
import { customerOrder, customerOrderTimeline, requireCustomer } from "@/server/customer";
import { orderDate, orderStatus, shipmentStatus, fulfillmentLabels, orderTimelineLabels } from "@/components/order-format";
import { number } from "@/components/store-format";

export default async function OrderPage({ params }) {
  const user = await requireCustomer();
  const order = await customerOrder(user.id, (await params).id);
  if (!order) notFound();
  const returns = await customerReturns(user.id, order.id);
  const canRequest = order.status === "paid" && order.shipments.some((shipment) => shipment.status === "delivered")
    && !returns.some((entry) => ["pending", "approved", "completed"].includes(entry.status));
  const timeline = await customerOrderTimeline(user.id, order.id);
  const address = order.shipping_address;
  const addressText = [address.recipient, address.province, address.city, address.street_address].filter(Boolean).join("، ");
  return <>
    <Link className="account-text-button" href="/account/orders">بازگشت به سفارش‌ها</Link>
    <h1 className="page-title">جزئیات سفارش</h1>
    <div className="account-list">
      <section className="account-panel">
        <h2>{order.status === "paid" && order.fulfillment_stage && !order.shipments.some(({ status }) => ["shipped", "delivered", "returned"].includes(status))
          ? fulfillmentLabels[order.fulfillment_stage] : orderStatus(order.status)}</h2>
        <p>{orderDate(order.created_at)} · شمارهٔ سفارش <bdi dir="ltr">{order.id.slice(0, 8)}</bdi></p>
        {["paid", "refunded"].includes(order.status) &&
          <Link className="button account-secondary" href={`/account/orders/${order.id}/receipt`}>مشاهدهٔ رسید سفارش</Link>}
        {order.payment_review && <p className="account-error">نتیجهٔ پرداخت در انتظار بررسی است.</p>}
        {order.status === "pending" && order.due && <p>مهلت پرداخت پایان یافته است.</p>}
        {order.status === "pending" && !order.due && !order.payment_review &&
          <>{order.payment_failed && <p>تلاش قبلی موفق نبود. می‌توانید دوباره اقدام کنید.</p>}<PaymentActions orderId={order.id} canRetry={Boolean(activeGateway(await operationsSettings()))} /></>}
      </section>
      <section className="account-panel">
        <h2>اقلام سفارش</h2>
        <ul className="order-items">
          {order.items.map((item) => <li key={item.sku}><strong>{item.title}</strong> <OrderVariant attributes={item.attributes} /> · {number(item.quantity)} عدد · <Price rial={item.unit_price_irr} /></li>)}
        </ul>
        <p>جمع کالاها <Price rial={order.subtotal_irr} /></p>
        {BigInt(order.discount_irr) > 0n && <p>تخفیف <Price rial={order.discount_irr} /></p>}
        <p>هزینهٔ ارسال <Price rial={order.shipping_irr} /></p>
        <p>مالیات <Price rial={order.tax_irr} /></p>
        {order.fee_irr !== "0" && <p>هزینهٔ جانبی <Price rial={order.fee_irr} /></p>}
        <p><strong>مبلغ کل <Price rial={order.total_irr} /></strong></p>
      </section>
      <section className="account-panel">
        <h2>ارسال و پیگیری</h2>
        <ol className="order-items">{timeline.map(({ action, happened_at }, index) => <li key={action + index}>
          {orderTimelineLabels[action]} · {orderDate(happened_at)}
        </li>)}</ol>
        {addressText && <p>{addressText}</p>}
        {order.shipments.length ? <ul className="order-items">{order.shipments.map((entry, index) => <li key={index}>
          {entry.method} · {shipmentStatus(entry.status)}
          {entry.tracking_code && <p>کد رهگیری <bdi dir="ltr">{entry.tracking_code}</bdi> {/^[0-9]{20,24}$/.test(entry.tracking_code) && <a href="https://tracking.post.ir/" target="_blank" rel="noopener noreferrer">سامانهٔ رهگیری پست</a>}</p>}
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
