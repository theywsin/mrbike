import Link from "next/link";
import { RideArt } from "@/components/ride-art";
import { Price } from "@/components/store-price";
import { Icon } from "@/components/store-icon";
import { orderDate, orderStatus } from "@/components/order-format";

export default function OrderList({ orders }) {
  if (!orders.length) return <div className="customer-empty">
    <RideArt name="crate" />
    <p>هنوز سفارشی ثبت نکرده‌اید.</p>
    <Link className="button button-primary" href="/shop">مشاهدهٔ محصولات <Icon name="arrow" size={18} /></Link>
  </div>;
  return <ul className="customer-orders">
    {orders.map(order => <li key={order.id}>
      <Link href={`/account/orders/${order.id}`}>
        <strong>سفارش <bdi dir="ltr">{order.id.slice(0, 8)}</bdi></strong>
        <span className="customer-order-status" data-status={order.status}>{orderStatus(order.status)}</span>
        <span>{orderDate(order.created_at)}</span>
        <span><Price rial={order.total_irr} /></span>
        <Icon name="chevron" size={18} />
      </Link>
    </li>)}
  </ul>;
}
