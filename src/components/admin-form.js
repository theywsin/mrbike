"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const errors = {
  CATEGORY_CYCLE: "یک دسته نمی‌تواند زیرمجموعهٔ خودش یا یکی از زیردسته‌هایش باشد.",
  INVALID_INPUT: "مقادیر فرم را بررسی کنید.",
  DUPLICATE: "این نشانی یا کد کالا قبلاً ثبت شده است.",
  RESERVED_STOCK: "موجودی کل نمی‌تواند کمتر از تعداد رزروشده باشد.",
  ORDER_NOT_PAID: "ارسال تنها برای سفارش پرداخت‌شده قابل ثبت است.",
  SHIPMENT_STATE: "وضعیت ارسال در این فاصله تغییر کرده است.",
  ORDER_NOT_PENDING: "مهلت این سفارش پایان یافته یا وضعیت آن تغییر کرده است.",
  PAYMENT_REVIEW: "نتیجهٔ پرداخت باید بررسی شود.",
  RETURN_STATE: "وضعیت درخواست تغییر کرده است. صفحه را تازه‌سازی کنید.",
  FORBIDDEN: "مجوز این عملیات را ندارید.",
};

export default function AdminForm({ entity, fixed, children, label = "ذخیره", destination, media = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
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
        for (const field of ["specs", "attributes"]) {
          if (field in fields) fields[field] = JSON.parse(fields[field] || "{}");
        }
        if (form.elements.namedItem("active")) fields.active = fields.active === "on";
        body = JSON.stringify({ ...fields, ...fixed, entity });
        headers = { "Content-Type": "application/json" };
      }
      const response = await fetch(url, { method: "POST", headers, body });
      if (response.status === 401) {
        router.replace("/login?next=admin");
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.code);
      if (destination && result.id) router.push(destination + result.id);
      else {
        if (!fixed?.id || media) form.reset();
        setMessage("ثبت شد.");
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
