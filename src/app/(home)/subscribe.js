"use server";

import { normalizePhone } from "@/components/phone";
import { getDatabase } from "@/server/db";

export async function subscribeNewsletter(_previous, formData) {
  const phone = normalizePhone(formData.get("phone"));
  if (!phone) return "شماره موبایل معتبر وارد کنید، مثل ۰۹۱۲۱۲۳۴۵۶۷.";
  if (formData.get("consent") !== "on") return "لطفاً دریافت پیامک را تأیید کنید.";
  try {
    await getDatabase().query("INSERT INTO commerce.sms_leads (phone) VALUES ($1) ON CONFLICT (phone) DO NOTHING", [phone]);
    return "درخواست شما دریافت شد. عضویت پس از تأیید فعال می‌شود.";
  } catch {
    return "ثبت شماره ممکن نشد. دوباره تلاش کنید.";
  }
}
