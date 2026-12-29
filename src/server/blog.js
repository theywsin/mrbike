import "server-only";
import { normalizedSearchSql, normalizeSearchText } from "@/server/search-normalization.mjs";
import { getDatabase } from "@/server/db";
import { audit } from "@/server/admin/access";
import { bool, invalid, missing, slug, text, uuid } from "@/server/admin/fields";
import { hasMedia } from "@/server/admin/media-library";
import { inTransaction } from "@/server/commerce/reservations.mjs";

export async function listArticles({ q = "", category = "", page = 1, admin = false } = {}) {
  const { rows } = await getDatabase().query(`
    SELECT id,slug,title,summary,category,image_key,image_alt,published_at
    FROM commerce.blog_articles
    WHERE ($1 OR published_at <= now()) AND ($2='' OR category=$2)
      AND strpos(${normalizedSearchSql("concat_ws(' ', title, summary, body)")}, $3) > 0
    ORDER BY published_at DESC NULLS LAST, updated_at DESC, id LIMIT 13 OFFSET $4
  `, [admin, category, normalizeSearchText(q), (page - 1) * 12]);
  return { articles: rows.slice(0, 12), more: rows.length > 12 };
}

export async function blogCategories() {
  const { rows } = await getDatabase().query("SELECT DISTINCT category FROM commerce.blog_articles WHERE published_at <= now() ORDER BY category");
  return rows.map(({ category }) => category);
}

export async function blogArticle(key, admin = false) {
  const { rows } = await getDatabase().query(admin
    ? "SELECT * FROM commerce.blog_articles WHERE id=$1"
    : "SELECT * FROM commerce.blog_articles WHERE slug=$1 AND published_at <= now()", [key]);
  return rows[0] ?? null;
}

export async function saveBlogArticle(actor, input) {
  const id = input.id ? uuid(input.id) : null;
  return inTransaction(getDatabase(), async (client) => {
    if (input.action === "delete") {
      uuid(id);
      const result = await client.query("DELETE FROM commerce.blog_articles WHERE id=$1 RETURNING slug", [id]);
      if (!result.rowCount) missing();
      await audit(client, actor, "blog_article", id, "delete", { slug: result.rows[0].slug });
      return { id };
    }
    const values = [slug(input.slug), text(input.title, 180), text(input.summary, 320), text(input.body, 12000),
      text(input.category, 80), text(input.seo_title, 70, true), text(input.seo_description, 180, true), bool(input.active)];
    const result = id
      ? await client.query(`
        UPDATE commerce.blog_articles SET slug=$1,title=$2,summary=$3,body=$4,category=$5,seo_title=$6,seo_description=$7,
          published_at=CASE WHEN $8 THEN coalesce(published_at,now()) END,updated_at=now()
        WHERE id=$9 RETURNING id
      `, [...values, id])
      : await client.query(`
        INSERT INTO commerce.blog_articles (slug,title,summary,body,category,seo_title,seo_description,published_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,CASE WHEN $8 THEN now() END) RETURNING id
      `, values);
    if (!result.rowCount) missing();
    const article = result.rows[0];
    if (!id && input.initial_image_key) {
      if (!await hasMedia(input.initial_image_key)) invalid();
      await client.query("UPDATE commerce.blog_articles SET image_key=$2,image_alt=$3 WHERE id=$1",
        [article.id, input.initial_image_key, text(input.initial_image_alt, 240, true)]);
    }
    await audit(client, actor, "blog_article", article.id, "save", { slug: values[0], published: values[7] });
    return article;
  });
}
