import Image from "next/image";
import QuickSearch from "@/components/quick-search";
import HomeHero from "./home-hero";
import Newsletter from "./newsletter";
import { articles } from "../guide/articles";
import "./home.css";
import Link from "next/link";
import { brands, categories, searchCatalog } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "@/components/store-ui";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [sections, catalog, sale, best, brandList] = await Promise.all([
    categories(), searchCatalog(), searchCatalog({ discounted: true }), searchCatalog({ sort: "best-selling" }), brands(),
  ]);
  return (
    <div className="store-home">
      <HomeHero />
      <div className="store-container home-content">
        <QuickSearch />
        <section id="categories" className="home-section categories-section">
          <div className="section-heading">
            <h2>دسته‌بندی‌ها</h2>
            <Link href="/shop">همه محصولات <Icon name="arrow" size={18} /></Link>
          </div>
          {sections.length ? (
            <div className="category-grid">
              {sections.map((entry) => (
                <Link key={entry.slug} href={`/shop/${encodeURIComponent(entry.slug)}`} className="category-card">
                  <ProductArt image={entry.image_key} art={entry.art} alt={entry.image_alt || ""} />
                  <div><h3>{entry.name}</h3><span><Icon name="arrow" size={17} /></span></div>
                </Link>
              ))}
            </div>
          ) : <p className="empty-message">دسته‌بندی‌های فروشگاه پس از ورود کاتالوگ نمایش داده می‌شوند.</p>}
        </section>

        <section className="home-section featured-section">
          <div className="section-heading">
            <h2>محصولات جدید</h2>
            <Link href="/shop">مشاهده فروشگاه <Icon name="arrow" size={18} /></Link>
          </div>
          {catalog.demo && <PreviewNotice />}
          {catalog.products.length ? (
            <div className="product-grid">
              {catalog.products.slice(0, 4).map((product) => <ProductCard key={product.slug} product={product} />)}
            </div>
          ) : <p className="empty-message">کاتالوگ فروشگاه در حال آماده‌سازی است.</p>}
        </section>

        {[
          { title: "پیشنهادهای تخفیف‌دار", items: sale.products, href: "/search?discounted=1" },
          { title: "پرفروش‌ترین محصولات", items: best.demo ? [] : best.products, href: "/search?sort=best-selling" },
        ].filter(({ items }) => items.length).map(({ title, items, href }) => <section key={title} className="home-section">
          <div className="section-heading"><h2>{title}</h2><Link href={href}>مشاهدهٔ همه <Icon name="arrow" size={18} /></Link></div>
          <div className="product-grid">{items.slice(0, 4).map((product) => <ProductCard key={product.slug} product={product} />)}</div>
        </section>)}
        {!catalog.demo && brandList.length > 0 && <section className="home-section">
          <div className="section-heading"><h2>برندها</h2></div>
          <div className="home-brands">{brandList.slice(0, 12).map(({ slug, name }) => <Link key={slug} href={`/search?${new URLSearchParams({ brand: slug })}`}>{name}</Link>)}</div>
        </section>}

        <section className="home-benefits" aria-labelledby="why-mrbike">
          <div><h2 id="why-mrbike">چرا مستربایک؟</h2><Link href="/guide">راهنمای خرید <Icon name="arrow" size={18} /></Link></div>
          {[
            ["bike", "انتخاب بر اساس مسیر"],
            ["tools", "قطعات و تجهیزات دوچرخه"],
            ["cart", "خرید آنلاین"],
            ["headset", "راهنمای انتخاب و نگهداری"],
          ].map(([icon, label]) => <div key={icon}><Icon name={icon} size={29} /><span>{label}</span></div>)}
        </section>

        <section id="journal" className="home-section">
          <div className="section-heading"><h2>مجله و آموزش</h2><Link href="/guide">مشاهدهٔ راهنماها <Icon name="arrow" size={18} /></Link></div>
          <div className="home-journal">
            {articles.map((article) => <article key={article.id}>
              <div className="home-journal-image"><Image src={article.image} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" /></div>
              <div className="home-journal-copy"><h3>{article.title}</h3><p>{article.summary}</p>
                <Link href={`/guide#${article.id}`}>مطالعهٔ مطلب <Icon name="arrow" size={16} /></Link>
              </div>
            </article>)}
          </div>
        </section>
        <Newsletter />
      </div>
    </div>
  );
}
