import Link from "next/link";

export default function NotFound() {
  return <div className="store-container page-shell state-page"><h1 className="page-title">صفحه پیدا نشد</h1><p>می‌توانید محصول یا دستهٔ موردنظر را در فروشگاه جست‌وجو کنید.</p><Link href="/shop" className="button button-primary">بازگشت به فروشگاه</Link></div>;
}
