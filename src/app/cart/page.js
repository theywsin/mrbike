import Link from "next/link";
import "./cart.css";
import PurchaseSteps from "@/components/purchase-steps";
import { CartView } from "@/components/checkout-client";

export const metadata = { title: "سبد خرید", robots: { index: false, follow: false } };

export default function CartPage() {
  return <div className="store-container page-shell cart-page">
    <header className="cart-heading">
      <h1 className="page-title">سبد خرید</h1>
      <Link href="/shop">ادامهٔ خرید ←</Link>
    </header>
    <PurchaseSteps current={1} />
    <CartView />
  </div>;
}
