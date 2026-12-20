import { CartView } from "@/components/checkout-client";

export const metadata = { title: "سبد خرید", robots: { index: false, follow: false } };

export default function CartPage() {
  return <div className="store-container page-shell">
    <h1 className="page-title">سبد خرید</h1>
    <CartView />
  </div>;
}
