import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { listArticles } from "@/server/blog";
import AdminForm from "@/components/admin-form";
import ArticleFields from "@/components/admin-article-fields";
import { orderDate } from "@/components/order-format";

export default async function AdminBlogPage({ searchParams }) {
  await requireAdmin();
  const page = Math.min(10000, Math.max(1, Number.parseInt((await searchParams).page, 10) || 1));
  const { articles, more } = await listArticles({ admin: true, page });
  return <>
    <h1 className="page-title">مدیریت وبلاگ</h1>
    <div className="admin-grid">
      <section className="account-panel"><h2>مقالهٔ جدید</h2>
        <AdminForm entity="blog_article" destination="/admin/blog/" label="ایجاد مقاله"><ArticleFields /></AdminForm>
      </section>
      <section className="account-panel"><h2>مقاله‌ها</h2>
        {articles.length ? <ul className="admin-records">{articles.map((article) => <li key={article.id}>
          <div><strong>{article.title}</strong><p>{article.category} · {article.published_at ? orderDate(article.published_at) : "پیش‌نویس"}</p></div>
          <Link className="button account-secondary" href={"/admin/blog/" + article.id}>ویرایش</Link>
        </li>)}</ul> : <p>هنوز مقاله‌ای ثبت نشده است.</p>}
        {(page > 1 || more) && <nav className="pagination">
          {page > 1 && <Link href={"?page=" + (page - 1)}>قبلی</Link>}
          {more && <Link href={"?page=" + (page + 1)}>بعدی</Link>}
        </nav>}
      </section>
    </div>
  </>;
}
