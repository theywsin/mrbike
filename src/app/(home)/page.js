import Link from "next/link";
import { categories, searchCatalog } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "@/components/store-ui";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [sections, catalog] = await Promise.all([categories(), searchCatalog()]);
  return (
    <>
      <section className="hero">
        <div className="store-container hero-inner">
          <div className="hero-copy">
            <h1>مستر<span>بایک</span></h1>
            <p className="hero-title">برای هر مسیر،<br />یک دوچرخه</p>
            <p className="hero-description">دوچرخه، قطعات و تجهیزات دوچرخه‌سواری</p>
            <Link href="/shop" className="button button-primary store-glow">مشاهده فروشگاه <Icon name="arrow" size={20} /></Link>
          </div>
        </div>
      </section>

      <div className="store-container home-content">
        <section id="categories" className="home-section categories-section">
          <div className="section-heading">
            <h2>دسته‌بندی‌ها</h2>
            <Link href="/shop">همه محصولات <Icon name="arrow" size={18} /></Link>
          </div>
          {sections.length ? (
            <div className="category-grid">
              {sections.map((entry) => (
                <Link key={entry.slug} href={`/shop/${encodeURIComponent(entry.slug)}`} className="category-card">
                  <ProductArt art={entry.art} />
                  <div><h3>{entry.name}</h3><span><Icon name="arrow" size={17} /></span></div>
                </Link>
              ))}
            </div>
          ) : <p className="empty-message">دسته‌بندی‌های فروشگاه پس از ورود کاتالوگ نمایش داده می‌شوند.</p>}
        </section>

        <section className="home-section featured-section">
          <div className="section-heading">
            <h2>محصولات منتخب</h2>
            <Link href="/shop">مشاهده فروشگاه <Icon name="arrow" size={18} /></Link>
          </div>
          {catalog.demo && <PreviewNotice />}
          {catalog.products.length ? (
            <div className="product-grid">
              {catalog.products.slice(0, 4).map((product) => <ProductCard key={product.slug} product={product} />)}
            </div>
          ) : <p className="empty-message">کاتالوگ فروشگاه در حال آماده‌سازی است.</p>}
        </section>

        <section className="guide-band">
          <div><h2>دوچرخهٔ مناسب مسیرت را پیدا کن</h2><p>نوع مسیر، اندازهٔ فریم و تجهیزات ضروری را قبل از انتخاب بررسی کن.</p></div>
          <Link href="/guide" className="button button-outline">راهنمای خرید <Icon name="arrow" size={18} /></Link>
        </section>
      </div>
    </>
  );
}
