import "server-only";
import { audit } from "@/server/admin/access";
import { invalid, missing, text, uuid } from "@/server/admin/fields";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";

const targets = { product: "products", category: "categories", brand: "brands", article: "blog_articles" };

function address(input) {
  const value = text(input, 500, true);
  if (!value) return "";
  if (/^\/(?!\/)[^\\\u0000-\u0020]*$/u.test(value)) return value;
  let url;
  try { url = new URL(value); } catch { invalid(); }
  if (url.protocol !== "https:" || url.username || url.password) invalid();
  return url.href;
}

export async function savePageMetadata(actor, input) {
  if (!Object.hasOwn(targets, input.kind)) invalid();
  const id = uuid(input.id);
  const fields = {
    title: text(input.title, 120, true), description: text(input.description, 250, true),
    keywords: text(input.keywords, 300, true).split(/[,،]/u).map((word) => word.trim()).filter(Boolean),
    canonical: address(input.canonical),
    socialTitle: text(input.socialTitle, 120, true), socialDescription: text(input.socialDescription, 250, true),
    image: address(input.image), imageAlt: text(input.imageAlt, 240, true),
  };
  return inTransaction(getDatabase(), async (client) => {
    const result = await client.query(`UPDATE commerce.${targets[input.kind]} SET seo_data=$2 WHERE id=$1`, [id, fields]);
    if (!result.rowCount) missing();
    await audit(client, actor, input.kind, id, "save_page_metadata", {});
    return { id };
  });
}

export function pageMetadata({ seo = {}, title, description, url, image, alt, type }) {
  const effectiveTitle = seo.title || title;
  const effectiveDescription = seo.description || description;
  const canonical = seo.canonical || url;
  const socialImage = seo.image || image;
  return {
    title: effectiveTitle, description: effectiveDescription, alternates: { canonical },
    ...(seo.keywords?.length && { keywords: seo.keywords }),
    openGraph: {
      ...(type && { type }),
      title: seo.socialTitle || effectiveTitle, description: seo.socialDescription || effectiveDescription,
      url: canonical,
      ...(socialImage && { images: [{ url: socialImage, alt: seo.imageAlt || alt || effectiveTitle }] }),
    },
  };
}
