import { Price } from "@/components/store-price";
import Link from "next/link";
import OrderVariant from "@/components/order-variant";
import { notFound } from "next/navigation";
import { customerOrder, requireCustomer } from "@/server/customer";
import { orderDate, orderStatus } from "@/components/order-format";
import { number } from "@/components/store-format";
import PrintReceipt from "./print-receipt";
import "./receipt.css";

export const metadata = { title: "رسید سفارش", robots: { index: false, follow: false } };

export default async function ReceiptPage({ params }) {
  const { id } = await params;
  const user = await requireCustomer();
  const order = await customerOrder(user.id, id);
  if (!order || !["paid", "refunded"].includes(order.status)) notFound();

  const address = order.shipping_address;
  const addressText = [address.province, address.city, address.street_address].filter(Boolean).join("، ");
  const totals = [
    ["جمع کالاها", order.subtotal_irr],
    ["تخفیف", order.discount_irr],
    ["هزینهٔ ارسال", order.shipping_irr],
    ["مالیات", order.tax_irr],
    ...(order.fee_irr !== "0" ? [["هزینهٔ جانبی", order.fee_irr]] : []),
    ["مبلغ کل سفارش", order.total_irr],
  ];

  return <div className="order-receipt">
    <div className="receipt-actions">
      <Link href={`/account/orders/${order.id}`} className="account-text-button">بازگشت به سفارش</Link>
      <PrintReceipt />
    </div>
    <article className="account-panel receipt-sheet">
      <header className="receipt-heading">
        <p>فروشگاه مستربایک</p>
        <h1 className="page-title">رسید سفارش</h1>
        <p>{orderStatus(order.status)} · {orderDate(order.created_at)}</p>
      </header>
      <dl className="receipt-meta">
        <div><dt>شمارهٔ سفارش</dt><dd><bdi dir="ltr">{order.id}</bdi></dd></div>
        {address.recipient && <div><dt>گیرنده</dt><dd>{address.recipient}</dd></div>}
        {addressText && <div><dt>نشانی ارسال</dt><dd>{addressText}</dd></div>}
      </dl>
      <div className="receipt-table" role="region" aria-label="اقلام رسید" tabIndex={0}>
        <table>
          <thead><tr>{["کالا", "تعداد", "قیمت واحد", "جمع"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{order.items.map((item) => <tr key={item.sku}>
            <th scope="row">{item.title} <OrderVariant attributes={item.attributes} /><small><bdi dir="ltr">{item.sku}</bdi></small></th>
            <td data-label="تعداد">{number(item.quantity)}</td>
            <td data-label="قیمت واحد"><Price rial={item.unit_price_irr} /></td>
            <td data-label="جمع"><Price rial={BigInt(item.unit_price_irr) * BigInt(item.quantity)} /></td>
          </tr>)}</tbody>
        </table>
      </div>
      <dl className="checkout-totals receipt-totals">
        {totals.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd><Price rial={amount} /></dd></div>)}
      </dl>
    </article>
  </div>;
}
