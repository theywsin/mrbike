import Link from "next/link";
import Image from "next/image";
import { blogCategories, listArticles } from "@/server/blog";
import { orderDate } from "@/components/order-format";
import "./blog.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "وبلاگ مستربایک", description: "مقاله‌ها و راهنمای دوچرخه‌سواری مستربایک", alternates: { canonical: "/blog" } };

export default async function BlogPage({ searchParams }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.replaceAll("\0", "").trim().slice(0, 100) : "";
  const category = typeof params.category === "string" ? params.category.replaceAll("\0", "").slice(0, 80) : "";
  const page = Math.min(10000, Math.max(1, Number.parseInt(params.page, 10) || 1));
  const [categories, { articles, more }] = await Promise.all([blogCategories(), listArticles({ q, category, page })]);
  const href = (n) => "/blog?" + new URLSearchParams({ q, category, page: String(n) });
  return <div className="store-container page-shell">
    <h1 className="page-title">وبلاگ مستربایک</h1>
    <form className="blog-filters" action="/blog">
      <label>جست‌وجو<input type="search" name="q" defaultValue={q} maxLength={100} /></label>
      <label>دسته<select name="category" defaultValue={category}><option value="">همهٔ دسته‌ها</option>
        {categories.map((item) => <option key={item}>{item}</option>)}
      </select></label>
      <button className="button button-primary">نمایش مقاله‌ها</button>
    </form>
    {articles.length ? <div className="blog-grid">{articles.map((article) => <article className="blog-card" key={article.id}>
      <Link href={"/blog/" + encodeURIComponent(article.slug)}>
        {article.image_key && <Image src={"/api/media/" + article.image_key} alt={article.image_alt} width={640} height={360}
          sizes="(max-width: 700px) 100vw, (max-width: 1024px) 50vw, 33vw" />}
        <div className="blog-card-copy">
          <p className="blog-byline">{article.category} · <time dateTime={article.published_at.toISOString()}>{orderDate(article.published_at)}</time></p>
          <h2>{article.title}</h2><p>{article.summary}</p>
        </div>
      </Link>
    </article>)}</div> : <p className="empty-message">مقاله‌ای برای نمایش پیدا نشد.</p>}
    {(page > 1 || more) && <nav className="pagination" aria-label="صفحه‌بندی مقاله‌ها">
      {page > 1 && <Link href={href(page - 1)}>قبلی</Link>}
      {more && <Link href={href(page + 1)}>بعدی</Link>}
    </nav>}
  </div>;
}
