import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/access";
import { blogArticle } from "@/server/blog";
import { isUuid } from "@/server/customer";
import AdminForm from "@/components/admin-form";
import AdminPageMetadata from "@/components/admin-page-metadata";
import AdminMediaPicker from "@/components/admin-media-picker";
import { mediaLibrary } from "@/server/admin/media-library";
import ArticleFields from "@/components/admin-article-fields";

export default async function AdminArticlePage({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [article, library] = await Promise.all([blogArticle(id, true), mediaLibrary()]);
  if (!article) notFound();
  return <>
    <Link href="/admin/blog" className="account-text-button">همهٔ مقاله‌ها</Link>
    <h1 className="page-title">{article.title}</h1>
    <div className="admin-grid">
      <section className="account-panel"><h2>محتوای مقاله</h2>
        <AdminForm entity="blog_article" fixed={{ id }}><ArticleFields article={article} /></AdminForm>
        <AdminPageMetadata item={article} kind="article" />
      </section>
      <section className="account-panel"><h2>تصویر شاخص</h2>
        {article.image_key && <Image src={"/api/media/" + article.image_key} alt={article.image_alt} width={480} height={270} />}
        <AdminForm media fixed={{ action: "upload", article: id }} label="بارگذاری تصویر">
          <label>تصویر<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
          <label>متن جایگزین<input name="alt" maxLength={240} defaultValue={article.image_alt} /></label>
        </AdminForm>
        <AdminMediaPicker keys={library} target={{ article: id }} />
        {article.image_key && <AdminForm media fixed={{ action: "remove", article: id }} label="برداشتن تصویر" />}
        <AdminForm entity="blog_article" fixed={{ id, action: "delete" }} redirectTo="/admin/blog"
          confirmMessage="این مقاله برای همیشه حذف شود؟" label="حذف مقاله" />
      </section>
    </div>
  </>;
}
