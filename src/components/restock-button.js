"use client";

import Link from "next/link";
import { useState } from "react";

export default function RestockButton({ slug, variantId, initialSubscribed }) {
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [busy, setBusy] = useState(false);
  const [message, show] = useState("");
  async function change() {
    if (busy) return;
    setBusy(true);
    show("");
    try {
      const response = await fetch("/api/catalog/restock", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, action: subscribed ? "remove" : "subscribe" }),
      });
      if (response.status === 401) { show("login"); return; }
      if (response.status === 409) { show("این تنوع حالا موجود است. صفحه را تازه‌سازی کنید."); return; }
      if (!response.ok) throw new Error();
      const result = await response.json();
      setSubscribed(result.subscribed);
      show(result.subscribed ? "درخواست اطلاع‌رسانی این تنوع ثبت شد." : "درخواست اطلاع‌رسانی لغو شد.");
    } catch { show("درخواست انجام نشد. دوباره تلاش کنید."); }
    finally { setBusy(false); }
  }
  return <div className="account-actions">
    <button className="button account-secondary" type="button" onClick={change} disabled={busy}>
      {subscribed ? "لغو اطلاع‌رسانی موجودی" : "وقتی موجود شد خبرم کن"}
    </button>
    {message && <p role="status">{message === "login" ? <Link href={`/login?product=${encodeURIComponent(slug)}&variant=${variantId}`}>برای ثبت اطلاع‌رسانی وارد حساب شوید.</Link> : message}</p>}
  </div>;
}
