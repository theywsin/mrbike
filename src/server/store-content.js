import "server-only";
import { cache } from "react";
import { getDatabase } from "@/server/db";
import { audit } from "@/server/admin/access";
import { asciiDigits } from "@/components/phone";
import { invalid, text } from "@/server/admin/fields";
import { inTransaction } from "@/server/commerce/reservations.mjs";

const id = "00000000-0000-4000-8000-000000000001";
export const homeSections = {
  hero: "بنر و اسلایدر", search: "جست‌وجو", categories: "دسته‌بندی‌ها", selected: "پیشنهادهای منتخب",
  latest: "محصولات جدید", sale: "تخفیف‌دارها", popular: "محبوب‌ترین‌ها", best: "پرفروش‌ها",
  brands: "برندها", benefits: "مزایای فروشگاه", reviews: "دیدگاه‌ها", journal: "مجله و آموزش", newsletter: "خبرنامه",
};

export const homeBenefits = {
  bike: "انتخاب بر اساس مسیر", tools: "قطعات و تجهیزات دوچرخه",
  cart: "خرید آنلاین", headset: "راهنمای انتخاب و نگهداری",
};

const defaults = {
  title: "مستر بایک | فروشگاه دوچرخه و تجهیزات",
  description: "فروشگاه دوچرخه، قطعات و تجهیزات مستر بایک",
  aboutText: "در مستربایک می‌توانید دوچرخه، قطعه و لوازم جانبی را بر اساس مسیر و نیازتان انتخاب کنید. از رفت‌وآمد روزانه تا رکاب‌زدن در مسیرهای کوهستانی، راهنمای خرید و مقایسهٔ مدل‌ها برای همین انتخاب کنار شماست.",
  contactText: "برای مشاورهٔ خرید، نام مدل و نوع مسیری را که در آن رکاب می‌زنید بفرستید. برای پیگیری خرید قبلی، شمارهٔ سفارش را در بخش پیگیری سفارش وارد کنید.",
  footerText: "دوچرخه، قطعات و تجهیزات دوچرخه‌سواری",
  footerLinks: [
    { label: "فروشگاه", href: "/shop" }, { label: "دسته‌بندی‌ها", href: "/#categories" },
    { label: "وبلاگ", href: "/blog" }, { label: "راهنمای خرید", href: "/guide" },
    { label: "پیگیری سفارش", href: "/account/orders/track" }, { label: "حساب کاربری", href: "/account" },
  ],
  sectionTitles: { ...homeSections, benefits: "چرا مستربایک؟", sale: "پیشنهادهای تخفیف‌دار",
    popular: "محبوب‌ترین محصولات", best: "پرفروش‌ترین محصولات", reviews: "دیدگاه کاربران",
    newsletter: "خبرنامهٔ مستربایک" },
  benefits: homeBenefits, newsletterText: "برای دریافت خبرهای فروشگاه و مطالب تازه عضو شوید.",
  sealHref: "", hidden: [], slideSeconds: 0, contactPhone: "", contactEmail: "", socialLinks: [
    { label: "واتساپ", href: "https://wa.me/989052191978" },
    { label: "اینستاگرام", href: "https://www.instagram.com/mrbikebbl/" },
    { label: "تلگرام", href: "https://t.me/mrbikebbl" },
  ], currency: "IRT",
};

export const storeContent = cache(async function storeContent() {
  const { rows: [row] } = await getDatabase().query("SELECT * FROM commerce.store_content WHERE id=$1", [id]);
  return { ...row, id, ...defaults, ...row?.content,
    sectionTitles: { ...defaults.sectionTitles, ...row?.content?.sectionTitles },
    benefits: { ...homeBenefits, ...row?.content?.benefits },
  };
});

function link(value, seal = false) {
  const href = text(value, 400, true);
  if (!href) return "";
  if (!seal && /^\/(?!\/)[^\\\u0000-\u0020]*$/u.test(href)) return href;
  let parsed;
  try { parsed = new URL(href); } catch { invalid(); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) invalid();
  if (seal && !(parsed.hostname === "enamad.ir" || parsed.hostname.endsWith(".enamad.ir"))) invalid();
  return parsed.href;
}

function linksFrom(value, external = false) {
  const links = text(value, 4500, true).split(/\r?\n/u).filter((line) => line.trim());
  if (links.length > 12) invalid();
  return links.map((line) => {
    const [label, href, ...extra] = line.split("|");
    if (extra.length || !href?.trim()) invalid();
    const url = link(href);
    if (external && !url.startsWith("https://")) invalid();
    return { label: text(label, 80), href: url };
  });
}

export async function saveStoreContent(actor, input) {
  const contactPhone = asciiDigits(text(input.contact_phone, 25, true));
  const contactEmail = text(input.contact_email, 254, true);
  const currency = input.currency ?? "IRT";
  if ((contactPhone && !/^[+]?\d[\d ()-]{4,23}\d$/.test(contactPhone)) ||
    (contactEmail && !/^[\w.!#$&'*+\x2f=^\x60{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(contactEmail)) ||
    !["IRR", "IRT"].includes(currency)) invalid();
  const slideSeconds = Number(input.slide_seconds);
  if (!Number.isInteger(slideSeconds) || (slideSeconds !== 0 && (slideSeconds < 5 || slideSeconds > 60))) invalid();
  const content = {
    title: text(input.title, 120), description: text(input.description, 250), footerText: text(input.footer_text, 500, true),
    footerLinks: linksFrom(input.footer_links), socialLinks: linksFrom(input.social_links, true),
    sectionTitles: Object.fromEntries(Object.keys(homeSections).map((key) =>
      [key, text(input["title_" + key], 100, true) || defaults.sectionTitles[key]])),
    benefits: Object.fromEntries(Object.entries(homeBenefits).map(([icon, label]) =>
      [icon, input["benefit_" + icon] === undefined ? label : text(input["benefit_" + icon], 100, true)])),
    newsletterText: input.newsletter_text === undefined ? defaults.newsletterText : text(input.newsletter_text, 240, true),
    ...(input.about_text !== undefined && { aboutText: text(input.about_text, 4000) }),
    ...(input.contact_text !== undefined && { contactText: text(input.contact_text, 4000) }),
    contactPhone, contactEmail, currency, sealHref: link(input.seal_href, true), slideSeconds,
    hidden: Object.keys(homeSections).filter((key) => input["show_" + key] !== "on"),
  };
  return inTransaction(getDatabase(), async (client) => {
    await client.query("UPDATE commerce.store_content SET content=coalesce(content,'{}'::jsonb) || $2::jsonb WHERE id=$1", [id, content]);
    await audit(client, actor, "store_content", id, "save", {});
    return { id };
  });
}
