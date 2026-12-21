"use server";

import { getDatabase } from "@/server/db";

export async function subscribeNewsletter(_previous, formData) {
  const input = formData.get("email");
  const email = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "آدرس ایمیل معتبر وارد کنید.";
  try {
    await getDatabase().query("INSERT INTO commerce.newsletter_subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING", [email]);
    return "عضویت شما ثبت شد.";
  } catch {
    return "ثبت ایمیل ممکن نشد. دوباره تلاش کنید.";
  }
}
