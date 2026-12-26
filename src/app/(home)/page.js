import Image from "next/image";
import QuickSearch from "@/components/quick-search";
import HomeHero from "./home-hero";
import HomeRail from "./home-rail";
import { homeCampaigns } from "@/server/campaigns";
import { recentPublishedReviews } from "@/server/feedback";
import { number } from "@/components/store-format";
import Newsletter from "./newsletter";
import { articles } from "../guide/articles";
import "./home.css";
import Link from "next/link";
import { brands, categories, featuredProducts, searchCatalog } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "@/components/store-ui";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [sections, catalog, sale, best, popular, brandList, campaigns, selected, reviews] = await Promise.all([
    categories({ withCover: true }),
    searchCatalog({ storefrontOnly: true }),
    searchCatalog({ storefrontOnly: true, discounted: true }),
    searchCatalog({ storefrontOnly: true, sort: "best-selling" }),
    searchCatalog({ storefrontOnly: true, sort: "popular", minRating: 1 }),
    brands({ storefrontOnly: true }), homeCampaigns(), featuredProducts(), recentPublishedReviews(),
  ]);
  return (
    <div className="store-home">
      <HomeHero key={campaigns.map(({ id, remaining_ms }) => `${id}:${remaining_ms}`).join(",")} campaigns={campaigns} />
      <div className="store-container home-content">
        <QuickSearch />
        <section id="categories" className="home-section categories-section">
          <div className="section-heading">
            <h2>دسته‌بندی‌ها</h2>
            <Link href="/shop">همه محصولات <Icon name="arrow" size={18} /></Link>
          </div>
          {sections.length ? (
            <HomeRail className="category-grid" label="دسته‌بندی‌ها">
              {sections.map((entry) => (
                <Link key={entry.slug} href={`/shop/${encodeURIComponent(entry.slug)}`} className="category-card">
                  <ProductArt image={entry.image_key} art={entry.art} alt={entry.image_alt || ""} />
                  <div><h3>{entry.name}</h3><span><Icon name="arrow" size={17} /></span></div>
                </Link>
              ))}
            </HomeRail>
          ) : <p className="empty-message">دسته‌بندی‌های فروشگاه پس از ورود کاتالوگ نمایش داده می‌شوند.</p>}
        </section>

        {selected.length > 0 && <section className="home-section home-offers" aria-labelledby="selected-products">
          <div className="section-heading"><h2 id="selected-products">پیشنهادهای منتخب</h2></div>
          <HomeRail className="product-grid" label="پیشنهادهای منتخب">
            {selected.map((product) => <ProductCard key={product.slug} product={product} />)}
          </HomeRail>
        </section>}

        <section className="home-section featured-section">
          <div className="section-heading">
            <h2>محصولات جدید</h2>
            <Link href="/shop">مشاهده فروشگاه <Icon name="arrow" size={18} /></Link>
          </div>
          {catalog.demo && <PreviewNotice />}
          {catalog.products.length ? (
            <HomeRail className="product-grid" label="محصولات جدید">
              {catalog.products.map((product) => <ProductCard key={product.slug} product={product} />)}
            </HomeRail>
          ) : <p className="empty-message">کاتالوگ فروشگاه در حال آماده‌سازی است.</p>}
        </section>

        {[
          { title: "پیشنهادهای تخفیف‌دار", items: sale.products, href: "/search?discounted=1" },
          { title: "محبوب‌ترین محصولات", items: popular.products, href: "/search?sort=popular&minRating=1" },
          { title: "پرفروش‌ترین محصولات", items: best.demo ? [] : best.products, href: "/search?sort=best-selling" },
        ].filter(({ items }) => items.length).map(({ title, items, href }) => <section key={title} className="home-section home-offers">
          <div className="section-heading"><h2>{title}</h2><Link href={href}>مشاهدهٔ همه <Icon name="arrow" size={18} /></Link></div>
          <HomeRail className="product-grid" label={title}>
            {items.map((product) => <ProductCard key={product.slug} product={product} />)}
          </HomeRail>
        </section>)}
        {!catalog.demo && brandList.length > 0 && <section className="home-section">
          <div className="section-heading"><h2>برندها</h2></div>
          <HomeRail className="home-brands" label="برندها">
            {brandList.slice(0, 12).map(({ slug, name }) => <Link key={slug} href={`/search?${new URLSearchParams({ brand: slug })}`}>{name}</Link>)}
          </HomeRail>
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

        {reviews.length > 0 && <section className="home-section home-reviews" aria-labelledby="home-reviews">
          <div className="section-heading"><h2 id="home-reviews">دیدگاه کاربران</h2></div>
          <HomeRail className="home-review-grid" label="دیدگاه کاربران">
            {reviews.map((review) => <figure key={review.id}>
              <span className="home-review-rating">{number(review.rating)} از ۵ <span aria-hidden="true">★</span></span>
              <blockquote dir="auto">{review.body}{review.shortened && "…"}</blockquote>
              <figcaption><Link href={`/product/${encodeURIComponent(review.slug)}#product-feedback`}>{review.title} <Icon name="arrow" size={16} /></Link></figcaption>
            </figure>)}
          </HomeRail>
        </section>}

        <section id="journal" className="home-section">
          <div className="section-heading"><h2>مجله و آموزش</h2><Link href="/guide">مشاهدهٔ راهنماها <Icon name="arrow" size={18} /></Link></div>
          <HomeRail className="home-journal" label="مجله و آموزش">
            {articles.map((article) => <article key={article.id}>
              <div className={`home-journal-image journal-${article.id}`}><Image src={article.id === "gear" ? "/mrbike-catalog.webp" : article.image} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" /></div>
              <div className="home-journal-copy"><h3>{article.title}</h3><p>{article.summary}</p>
                <Link href={`/guide#${article.id}`}>مطالعهٔ مطلب <Icon name="arrow" size={16} /></Link>
              </div>
            </article>)}
          </HomeRail>
        </section>
        <Newsletter />
      </div>
    </div>
  );
}
