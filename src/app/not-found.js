import Link from "next/link";
import QuickSearch from "@/components/quick-search";
import { RideArt } from "@/components/ride-art";
import { Icon } from "@/components/store-icon";
import "./not-found.css";

export const metadata = { title: "صفحه پیدا نشد | خطای ۴۰۴", robots: { index: false } };

function RoadClosed() {
  return <div className="detour-scene" dir="ltr" aria-hidden="true">
    <div className="detour-road" />
    <div className="detour-number">
      <span>4</span><RideArt large name="coin" /><span>4</span>
    </div>
    <RideArt large name="car" className="detour-car" />
    <RideArt large name="cone" className="detour-far" />
    <RideArt large name="barrier" className="detour-barrier" />
    <RideArt large name="cone" className="detour-near" />
  </div>;
}

export default function NotFound() {
  return <div className="store-container detour">
    <RoadClosed />
    <div className="detour-copy">
      <p className="detour-label">خطای ۴۰۴</p>
      <h1>صفحه پیدا نشد</h1>
      <p>این مسیر بسته است. برای پیدا کردن محصول، نام یا کد آن را جست‌وجو کنید.</p>
      <QuickSearch placeholder="نام یا کد محصول" />
      <nav aria-label="مسیرهای بازگشت">
        <Link href="/shop"><Icon name="bike" />بازگشت به فروشگاه</Link>
        <Link href="/"><Icon name="home" size={19} />صفحهٔ اصلی</Link>
      </nav>
    </div>
  </div>;
}
