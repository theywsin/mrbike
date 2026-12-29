import BikeFinder from "./bike-finder";
import { Riders } from "@/components/ride-art";
import Link from "next/link";
import { Icon } from "@/components/store-ui";

export const metadata = { title: "راهنمای خرید دوچرخه", alternates: { canonical: "/guide" } };

export default async function GuidePage({ searchParams }) {
  return <article className="store-container page-shell guide-page">
    <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} />راهنمای خرید</nav>
    <header className="guide-intro">
      <div>
        <h1 className="page-title">راهنمای انتخاب دوچرخه</h1>
        <Link href="/shop" className="button button-primary">مشاهدهٔ فروشگاه <Icon name="arrow" size={18} /></Link>
      </div>
      <Riders cycling />
    </header>
    <BikeFinder values={await searchParams} />
    <nav className="guide-index" aria-label="موضوعات راهنمای خرید">
      <Link href="#choose">نوع مسیر</Link>
      <Link href="#size">سایز فریم</Link>
      <Link href="#gear">تجهیزات</Link>
      <Link href="#care">نگهداری</Link>
    </nav>
    <section id="choose"><h2>از مسیر شروع کنید</h2><p>برای رفت‌وآمد شهری، حالت نشستن و امکان نصب تجهیزات را بررسی کنید. اگر بیشتر روی مسیر خاکی و ناهموار می‌رانید، نوع لاستیک و سیستم تعلیق را در نظر بگیرید.</p></section>
    <section id="size"><h2>اندازهٔ فریم را بررسی کنید</h2><p>قد را با راهنمای سایزبندی همان مدل مقایسه کنید. اندازه‌های یکسان ممکن است بین برندها حس متفاوتی داشته باشند.</p></section>
    <section id="gear"><h2>تجهیزات همراه را در نظر بگیرید</h2><p>کلاه متناسب با اندازهٔ سر، چراغ و ابزار پنچرگیری از تجهیزاتی هستند که می‌توانید کنار دوچرخه بررسی کنید.</p></section>
    <section id="care"><h2>نگهداری دوچرخه</h2><p>قبل از سواری ترمزها، فشار لاستیک و محکم بودن چرخ‌ها را بررسی کنید. پس از سواری در مسیر خیس، زنجیر را تمیز و خشک کنید و با روان‌کنندهٔ مناسب روغن بزنید.</p></section>
    <Link href="/shop" className="button button-primary">مشاهدهٔ دوچرخه‌ها <Icon name="arrow" size={18} /></Link>
  </article>;
}
