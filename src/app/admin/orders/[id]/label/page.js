import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminOrder } from "@/server/admin/orders";
import { operationsSettings } from "@/server/commerce/operations";
import PrintReceipt from "@/app/account/orders/[id]/receipt/print-receipt";
import "./label.css";

export const metadata = { title: "برچسب دستی ارسال" };

export default async function ShippingLabelPage({ params }) {
  await requireAdmin();
  const { id } = await params;
  const [order, { sender }] = await Promise.all([adminOrder(id), operationsSettings()]);
  if (!order || !["paid","refunded"].includes(order.status)) notFound();
  const shipment = order.shipments.find(({ tracking_code }) => tracking_code);
  const address = order.shipping_address;
  return <article className="account-panel shipping-label">
    <div className="account-actions label-actions"><Link href={"/admin/orders/" + id}>بازگشت به سفارش</Link><PrintReceipt label="چاپ برچسب" /></div>
    <h1 className="page-title">برچسب دستی ارسال</h1>
    <p>سفارش <bdi dir="ltr">{order.id}</bdi></p><p>{shipment?.method || order.method}</p>
    {shipment && <p>کد رهگیری ثبت‌شده <bdi dir="ltr">{shipment.tracking_code}</bdi></p>}
    {order.items.some(({ parcel }) => Object.keys(parcel).length > 0) && <section><h2>مشخصات بسته‌بندی کالاها</h2>
      <ul>{order.items.map(({ title, sku, quantity, parcel }) => <li key={sku}>
        {title} × {quantity} · {parcel.weight_g ? `${parcel.weight_g} گرم برای هر واحد` : "وزن ثبت نشده"}
        {parcel.length_mm && parcel.width_mm && parcel.height_mm && <> · <bdi>{parcel.length_mm} × {parcel.width_mm} × {parcel.height_mm}</bdi> میلی‌متر</>}
      </li>)}</ul>
    </section>}
    <section><h2>فرستنده</h2><p>{sender.name || "مستربایک"}</p><p>{sender.address}</p>
      {sender.postal && <p>کد پستی <bdi dir="ltr">{sender.postal}</bdi></p>}
      {sender.phone && <p>موبایل <bdi dir="ltr">{sender.phone}</bdi></p>}
    </section>
    <section><h2>گیرنده</h2><p>{address.recipient}</p><p>{[address.province,address.city,address.street_address].filter(Boolean).join("، ")}</p>
      {address.postal_code && <p>کد پستی <bdi dir="ltr">{address.postal_code}</bdi></p>}
      {address.phone && <p>موبایل <bdi dir="ltr">{address.phone}</bdi></p>}
    </section>
  </article>;
}
