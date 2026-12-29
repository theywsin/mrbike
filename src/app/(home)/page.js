import BrandStrip from "./brand-strip";
import RideBanner from "@/components/ride-banner";
import Image from "next/image";
import QuickSearch from "@/components/quick-search";
import HomeHero from "./home-hero";
import HomeRail from "./home-rail";
import { homeCampaigns } from "@/server/campaigns";
import { storeContent } from "@/server/store-content";
import { recentPublishedReviews } from "@/server/feedback";
import { number } from "@/components/store-format";
import Newsletter from "./newsletter";
import { listArticles } from "@/server/blog";
import "./home.css";
import Link from "next/link";
import { brands, categories, featuredProducts, searchCatalog } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "@/components/store-ui";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [sections, catalog, sale, best, popular, brandList, campaigns, selected, reviews, settings, journal] = await Promise.all([
    categories({ withCover: true, storefrontOnly: true }),
    searchCatalog({ storefrontOnly: true, availableFirst: true }),
    searchCatalog({ storefrontOnly: true, discounted: true }),
    searchCatalog({ storefrontOnly: true, sort: "best-selling" }),
    searchCatalog({ storefrontOnly: true, sort: "popular", minRating: 1 }),
    brands({ storefrontOnly: true }), homeCampaigns(), featuredProducts(), recentPublishedReviews(), storeContent(), listArticles(),
  ]);
  const titles = settings.sectionTitles;
  const show = (key) => !settings.hidden.includes(key);
  return (
    <div className="store-home">
      {show("hero") && <HomeHero key={campaigns.map(({ id, remaining_ms }) => `${id}:${remaining_ms}`).join(",")}
        campaigns={campaigns} slideSeconds={settings.slideSeconds} />}
      {show("search") && <div className="store-container home-search"><QuickSearch /></div>}
      <div className="store-container home-content">
        <section hidden={!show("categories")} id="categories" className="home-section categories-section">
          <div className="section-heading">
            <h2>{titles.categories}</h2>
            <Link href="/shop">فروشگاه <Icon name="arrow" size={18} /></Link>
          </div>
          {sections.length ? (
            <HomeRail className="category-grid" label={titles.categories}>
              {sections.map((entry) => (
                <Link key={entry.slug} href={`/shop/${encodeURIComponent(entry.slug)}`} className="category-card">
                  {entry.slug === "mountain-bikes" && (!entry.image_key || entry.image_alt === "نشان مستر بایک برای آزمون ورود رسانه")
                    ? <div className="product-art"><Image src="/mrbike-hero.webp" alt="" fill sizes="20vw" style={{ objectFit:"cover",padding:0 }} /></div>
                    : <ProductArt image={entry.image_key} art={entry.art} alt={entry.image_alt || ""} />}
                  <div><h3>{entry.name}</h3><span><Icon name="arrow" size={17} /></span></div>
                </Link>
              ))}
            </HomeRail>
          ) : <p className="empty-message">دسته‌بندی‌های فروشگاه پس از ورود کاتالوگ نمایش داده می‌شوند.</p>}
        </section>

        {show("selected") && selected.length > 0 && <section className="home-section home-offers" aria-labelledby="selected-products">
          <div className="section-heading"><h2 id="selected-products">{titles.selected}</h2></div>
          <HomeRail className="product-grid" label={titles.selected}>
            {selected.map((product) => <ProductCard key={product.slug} product={product} />)}
          </HomeRail>
        </section>}

        <section hidden={!show("latest")} id="latest-products" className="home-section featured-section">
          <div className="section-heading">
            <h2>{titles.latest}</h2>
            <Link href="/shop">همهٔ محصولات <Icon name="arrow" size={18} /></Link>
          </div>
          {(catalog.demo || process.env.CATALOG_DEMO === "1") && <PreviewNotice />}
          {catalog.products.length ? (
            <HomeRail className="product-grid" label={titles.latest}>
              {catalog.products.map((product) => <ProductCard key={product.slug} product={product} />)}
            </HomeRail>
          ) : <p className="empty-message">کاتالوگ فروشگاه در حال آماده‌سازی است.</p>}
        </section>

        {[
          { key: "sale", title: titles.sale, items: sale.products, href: "/search?discounted=1" },
          { key: "popular", title: titles.popular, items: popular.products, href: "/search?sort=popular&minRating=1" },
          { key: "best", title: titles.best, items: best.demo ? [] : best.products, href: "/search?sort=best-selling" },
        ].filter(({ key, items }) => show(key) && items.length).map(({ key, title, items, href }) => <section key={key} className="home-section home-offers" data-offer={key}>
          <div className="section-heading"><h2>{title}</h2><Link href={href}>مشاهدهٔ همه <Icon name="arrow" size={18} /></Link></div>
          <HomeRail className="product-grid" label={title}>
            {items.map((product) => <ProductCard key={product.slug} product={product} />)}
          </HomeRail>
        </section>)}
        {show("brands") && !catalog.demo && brandList.length > 0 && <section className="home-section">
          <div className="section-heading"><h2>{titles.brands}</h2></div>
          <BrandStrip label={titles.brands}>
            {brandList.slice(0, 12).map(({ slug, name, image_key, image_alt }) => <Link key={slug} href={"/brands/" + encodeURIComponent(slug)}>
              {image_key && <Image src={"/api/media/" + image_key} alt={image_alt} width={90} height={45} />}{name}
            </Link>)}
          </BrandStrip>
        </section>}

        <RideBanner />
        <section hidden={!show("benefits")} className="home-benefits" aria-labelledby="why-mrbike">
          <div><h2 id="why-mrbike">{titles.benefits}</h2><Link href="/guide">راهنمای خرید <Icon name="arrow" size={18} /></Link></div>
          {Object.entries(settings.benefits).filter(([, label]) => label).map(([icon, label]) => <div key={icon}><Icon name={icon} size={29} /><span>{label}</span></div>)}
        </section>

        {show("reviews") && reviews.length > 0 && <section className="home-section home-reviews" aria-labelledby="home-reviews">
          <div className="section-heading"><h2 id="home-reviews">{titles.reviews}</h2></div>
          <HomeRail className="home-review-grid" label={titles.reviews}>
            {reviews.map((review) => <figure key={review.id}>
              <span className="home-review-rating">{number(review.rating)} از ۵ <span aria-hidden="true">★</span></span>
              <blockquote dir="auto">{review.body}{review.shortened && "…"}</blockquote>
              <figcaption><Link href={`/product/${encodeURIComponent(review.slug)}#product-feedback`}>{review.title} <Icon name="arrow" size={16} /></Link></figcaption>
            </figure>)}
          </HomeRail>
        </section>}

        {show("journal") && <section id="journal" className="home-section">
          <div className="section-heading"><h2>{titles.journal}</h2><Link href="/blog">مشاهدهٔ مقالات <Icon name="arrow" size={18} /></Link></div>
          {journal.articles.length ? <HomeRail className="home-journal" label={titles.journal}>
            {journal.articles.slice(0, 6).map((article) => <article key={article.id}>
              {article.image_key && <div className="home-journal-image"><Image src={`/api/media/${article.image_key}`} alt={article.image_alt} fill sizes="(max-width: 700px) 100vw, 33vw" /></div>}
              <div className="home-journal-copy"><h3>{article.title}</h3><p>{article.summary}</p>
                <Link href={`/blog/${encodeURIComponent(article.slug)}`}>مطالعهٔ مطلب <Icon name="arrow" size={16} /></Link>
              </div>
            </article>)}
          </HomeRail> : <Link href="/guide">راهنمای خرید <Icon name="arrow" size={16} /></Link>}
        </section>}
        {show("newsletter") && <Newsletter title={titles.newsletter} description={settings.newsletterText} />}
      </div>
    </div>
  );
}
