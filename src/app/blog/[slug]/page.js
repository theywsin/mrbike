import { routeSlug } from "@/server/route-slug";
import Link from "next/link";
import Image from "next/image";
import { cache } from "react";
import { notFound } from "next/navigation";
import { blogArticle } from "@/server/blog";
import { orderDate } from "@/components/order-format";
import MarkdownContent from "@/components/markdown-content";
import { pageMetadata } from "@/server/page-metadata";
import "../blog.css";

export const dynamic = "force-dynamic";
const getArticle = cache(blogArticle);

export async function generateMetadata({ params }) {
  const article = await getArticle(routeSlug((await params).slug));
  if (!article) return {};
  const title = article.seo_title || article.title;
  const description = article.seo_description || article.summary;
  const url = "/blog/" + encodeURIComponent(article.slug);
  return pageMetadata({ seo: article.seo_data, title, description, url, type: "article",
    image: article.image_key ? "/api/media/" + article.image_key : undefined, alt: article.image_alt });
}

export default async function ArticlePage({ params }) {
  const article = await getArticle(routeSlug((await params).slug));
  if (!article) notFound();
  return <div className="store-container page-shell">
    <article className="blog-reading">
      <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/blog">وبلاگ</Link>
        <Link href={"/blog?" + new URLSearchParams({ category: article.category })}>{article.category}</Link></nav>
      <h1 className="page-title">{article.title}</h1>
      <p className="blog-byline"><time dateTime={article.published_at.toISOString()}>{orderDate(article.published_at)}</time></p>
      <p>{article.summary}</p>
      {article.image_key && <Image src={"/api/media/" + article.image_key} alt={article.image_alt} width={1200} height={680}
        sizes="(max-width: 780px) 100vw, 780px" />}
      <MarkdownContent source={article.body} />
    </article>
  </div>;
}
