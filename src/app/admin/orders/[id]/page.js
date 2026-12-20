import Link from "next/link";
import { notFound } from "next/navigation";
import AdminForm from "@/components/admin-form";
import { orderDate, orderStatus, shipmentStatus } from "@/components/order-format";
import { priceDisplay } from "@/components/store-format";
import { requireAdmin } from "@/server/admin/access";
import { adminOrder } from "@/server/admin/orders";
import { localPhone } from "@/components/phone";

const payStatus = { pending: "در انتظار", paid: "تأییدشده", failed: "ناموفق", review: "نیازمند بررسی", refunded: "بازپرداخت‌شده" };
const reviewReasons = { receipt_mismatch: "مبلغ یا مرجع ناسازگار", after_expiry: "پرداخت دیررس", order_closed: "سفارش قبلاً بسته شده", reservation_missing: "رزرو موجودی یافت نشد" };
const actions = { cancel: "لغو سفارش", ship: "ثبت ارسال", deliver: "ثبت تحویل", return: "ثبت بازگشت کالا" };

function ShippingForm({ order, shipment }) {
  return <AdminForm entity="order" fixed={{ action: "ship", id: order.id, shipment_id: shipment?.id }} label="ثبت ارسال">
    <label>روش ارسال<input name="method" defaultValue={shipment?.method || order.method} maxLength={120} required /></label>
    <label>کد رهگیری<input name="tracking_code" dir="ltr" maxLength={100} required /></label>
  </AdminForm>;
}

export default async function OrderAdmin({ params }) {
  await requireAdmin();
  const order = await adminOrder((await params).id);
  if (!order) notFound();
  const address = order.shipping_address;
  return <>
    <Link href="/admin/orders" className="account-text-button">بازگشت به سفارش‌ها</Link>
    <h1 className="page-title">سفارش <bdi>{order.id.slice(0, 8)}</bdi></h1>
    <div className="admin-grid">
      <section className="account-panel">
        <h2>{orderStatus(order.status)}</h2>
        <p>{orderDate(order.created_at)} · {priceDisplay(order.total_irr)}</p>
        <p>{[address.recipient, address.province, address.city, address.street_address].filter(Boolean).join("، ")}</p>
        {address.phone && <p>موبایل <bdi>{localPhone(address.phone)}</bdi></p>}
        {address.postal_code && <p>کد پستی <bdi>{address.postal_code}</bdi></p>}
        <h3 className="admin-heading">اقلام سفارش</h3>
        <ul className="order-items">{order.items.map((item) => <li key={item.sku}>
          {item.title} · <bdi>{item.sku}</bdi> × {item.quantity} · {priceDisplay(item.unit_price_irr)}
        </li>)}</ul>
        {order.status === "pending" && !order.due && !order.payment_review &&
          <details className="admin-details"><summary>لغو سفارش معلق</summary>
            <p>با تأیید، رزرو کالا آزاد می‌شود.</p>
            <AdminForm entity="order" fixed={{ action: "cancel", id: order.id }} label="تأیید لغو" />
          </details>}
      </section>
      <section className="account-panel">
        <h2>پرداخت</h2>
        {!order.payments.length && <p>تلاشی برای پرداخت ثبت نشده است.</p>}
        <ul className="admin-records">{order.payments.map((payment) => <li key={payment.id}><div>
          <strong>{payStatus[payment.status]} · {priceDisplay(payment.amount_irr)}</strong>
          {payment.reference && <p>مرجع <bdi>{payment.reference}</bdi></p>}
          {payment.review_reason && <p className="account-error">{reviewReasons[payment.review_reason] ?? payment.review_reason}</p>}
        </div></li>)}</ul>
      </section>
    </div>
    <section className="account-panel">
      <h2>ارسال و رهگیری</h2>
      {!order.shipments.length && (order.status === "paid" ? <ShippingForm order={order} /> : <p>ارسالی ثبت نشده است.</p>)}
      {order.shipments.map((shipment) => <div key={shipment.id} className="admin-details">
        <p>{shipment.method} · {shipmentStatus(shipment.status)} {shipment.tracking_code && <bdi>{shipment.tracking_code}</bdi>}</p>
        {order.status === "paid" && shipment.status === "pending" && <ShippingForm order={order} shipment={shipment} />}
        {order.status === "paid" && shipment.status === "shipped" && <AdminForm entity="order" fixed={{ action: "deliver", id: order.id, shipment_id: shipment.id }} label="ثبت تحویل" />}
        {order.status === "paid" && ["shipped", "delivered"].includes(shipment.status) &&
          <details className="admin-details"><summary>ثبت بازگشت کالا</summary><p>این ثبت مربوط به وضعیت مرسوله است.</p>
            <AdminForm entity="order" fixed={{ action: "return", id: order.id, shipment_id: shipment.id }} label="تأیید بازگشت" />
          </details>}
      </div>)}
    </section>
    {order.history.length > 0 && <section className="account-panel">
      <h2>تاریخچه عملیات مدیریت</h2>
      <ul className="order-items">{order.history.map((entry, index) => <li key={index}>{actions[entry.action]} · {orderDate(entry.created_at)}</li>)}</ul>
    </section>}
  </>;
}
