"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const errors = {
  RIDE_SPEED: "حداکثر سرعت نباید از سرعت شروع کمتر باشد.",
  RIDE_IDLE: "حداقل سکهٔ جایزهٔ اول باید بیشتر از تعداد سکه‌های هر بخش باشد تا بدون عبور از مانع جایزه‌ای صادر نشود.",
  RIDE_TIERS: "تعداد سکه و مبلغ هر مرحله باید بیشتر از مرحلهٔ قبل باشد.",
  RIDE_STALE: "اطلاعات بازی تغییر کرده است. صفحه را تازه کنید و دوباره بررسی کنید.",
  CATEGORY_CYCLE: "یک دسته نمی‌تواند زیرمجموعهٔ خودش یا یکی از زیردسته‌هایش باشد.",
  VARIANT_ATTRIBUTES: "نام ویژگی‌ها را یکتا وارد کنید. هر تنوع باید همان ویژگی‌ها را با ترکیب متفاوت داشته باشد.",
  UPLOAD_FAILED: "بارگذاری تصویر انجام نشد. فایل را بررسی کنید و دوباره تلاش کنید.",
  IMAGE_REQUIRED: "ابتدا یک تصویر انتخاب کنید.",
  IMAGE_TOO_LARGE: "حجم تصویر بیشتر از ۱۰ مگابایت است.",
  IMAGE_FORMAT: "فرمت تصویر باید PNG، JPEG یا WebP باشد.",
  IMAGE_GALLERY_FULL: "گالری به ظرفیت ۱۰۰ تصویر رسیده است.",
  INVALID_INPUT: "مقادیر فرم را بررسی کنید.",
  INVALID_COMPARE_PRICE: "قیمت فروش باید از قیمت پیش از تخفیف هر تنوع کمتر باشد.",
  DUPLICATE: "این نشانی یا کد کالا قبلاً ثبت شده است.",
  RESERVED_STOCK: "موجودی کل نمی‌تواند کمتر از تعداد رزروشده باشد.",
  ORDER_NOT_PAID: "ارسال تنها برای سفارش پرداخت‌شده قابل ثبت است.",
  SHIPMENT_STATE: "وضعیت ارسال در این فاصله تغییر کرده است.",
  ORDER_NOT_PENDING: "مهلت این سفارش پایان یافته یا وضعیت آن تغییر کرده است.",
  PAYMENT_REVIEW: "نتیجهٔ پرداخت باید بررسی شود.",
  RETURN_STATE: "وضعیت درخواست تغییر کرده است. صفحه را تازه‌سازی کنید.",
  FORBIDDEN: "مجوز این عملیات را ندارید.",
};

async function uploadImage(file) {
  const response = await fetch("/api/admin/media?library=1&action=upload", { method: "POST", body: file });
  const image = await response.json().catch(() => null);
  if (!response.ok || !image?.key) throw new Error(image?.code ?? "UPLOAD_FAILED");
  return image.key;
}

function collectAttributes(data, prefix) {
  const keys = data.getAll(prefix + "attribute_key");
  const values = data.getAll(prefix + "attribute_value");
  const originals = data.getAll(prefix + "attribute_original");
  const entries = [];
  for (const [index, raw] of keys.entries()) {
    const key = raw.trim();
    const value = values[index]?.trim();
    if (!key && !value) continue;
    if (!key || !value || entries.some(([name]) => name === key)) throw new Error("VARIANT_ATTRIBUTES");
    const original = originals[index] ? JSON.parse(originals[index]) : undefined;
    entries.push([key, original !== undefined && JSON.stringify(original) === value ? original : value]);
  }
  return Object.fromEntries(entries);
}

export default function AdminForm({ entity, fixed, children, label = "ذخیره", destination, redirectTo, confirmMessage, media = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || (confirmMessage && !window.confirm(confirmMessage))) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const fields = Object.fromEntries(formData);
    if (entity === "product_bulk" || entity === "variant_bulk") fields.ids = formData.getAll("ids");
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      let url = "/api/admin", body, headers;
      if (media) {
        const { file, ...params } = fields;
        url += "/media?" + new URLSearchParams({ ...params, ...fixed });
        body = file;
      } else {
        if (formData.has("gallery_files")) {
          const files = formData.getAll("gallery_files").filter(file => file.size);
          const alts = formData.getAll("gallery_alt");
          delete fields.gallery_files;
          delete fields.gallery_alt;
          fields.gallery = [];
          for (const [index, file] of files.entries()) {
            setMessage(`بارگذاری عکس ${index + 1} از ${files.length}…`);
            fields.gallery.push({ key: await uploadImage(file), alt: alts[index] || "" });
          }
        }
        const initialImage = fields.initial_image;
        delete fields.initial_image;
        if (initialImage instanceof File && initialImage.size) fields.initial_image_key = await uploadImage(initialImage);
        if (entity === "product" && fields.product_kind) {
          const variants = new Map();
          for (const name of Object.keys(fields)) {
            const match = /^variant_(\d+)_(.+)$/.exec(name);
            if (!match) continue;
            const [, index, key] = match;
            if (!variants.has(index)) variants.set(index, { active: false, preorder: false });
            const row = variants.get(index);
            if (key === "image_file") {
              if (fields[name] instanceof File && fields[name].size) row.image_key = await uploadImage(fields[name]);
            } else if (!key.startsWith("attribute_")) {
              row[key] = ["active", "preorder"].includes(key) ? fields[name] === "on" : fields[name];
            }
            delete fields[name];
          }
          fields.variants = [...variants.values()];
          if (fields.product_kind === "variable") {
            for (const [index, variant] of variants) variant.attributes = collectAttributes(formData, `variant_${index}_`);
          }
        }
        if (entity === "variant" && formData.has("attribute_key")) fields.attributes = collectAttributes(formData, "");
        for (const field of ["specs", "attributes"]) {
          if (typeof fields[field] === "string") fields[field] = JSON.parse(fields[field] || "{}");
        }
        for (const name of ["active", "preorder"]) {
          if (form.elements.namedItem(name)) fields[name] = fields[name] === "on";
        }
        body = JSON.stringify({ ...fields, ...fixed, entity });
        headers = { "Content-Type": "application/json" };
      }
      const response = await fetch(url, { method: "POST", headers, body });
      if (response.status === 401) {
        router.replace("/admin-login");
        return;
      }
      const result = await response.json().catch(() => null);
      if (!response.ok || !result) throw new Error(result?.code ?? (media ? "UPLOAD_FAILED" : "UNAVAILABLE"));
      if (redirectTo) { router.push(redirectTo); router.refresh(); }
      else if (destination && result.id) router.push(destination + result.id);
      else {
        if (!fixed?.id || media) form.reset();
        setMessage(entity === "variant_generate" ? `${result.created} ترکیب تازه ساخته شد.` :
          entity === "sms_dispatch" ? ({ accepted: "سرویس پیامک را پذیرفت.", review: "نتیجهٔ ارسال نیازمند بررسی است.", cancelled: "ارسال لغو شد.", empty: "این پیام دیگر در صف نیست." }[result.result] ?? "نتیجه ثبت شد.") :
          ["sms_reminder", "sms_marketing"].includes(entity) ? `${result.created} پیام به صف اضافه شد.` : "ثبت شد.");
        router.refresh();
      }
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof SyntaxError ? "ساختار JSON مشخصات را بررسی کنید." :
        errors[failure.message] ?? "عملیات انجام نشد. دوباره تلاش کنید.");
    } finally { setBusy(false); }
  }

  return <form onSubmit={submit} className="account-form admin-form">
    {children}
    <button className="button button-primary" disabled={busy}>{busy ? "در حال ثبت…" : label}</button>
    {message && <p className={error ? "account-error" : "account-message"} role={error ? "alert" : "status"}>{message}</p>}
  </form>;
}
