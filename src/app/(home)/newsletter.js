"use client";

import { useActionState } from "react";
import { subscribeNewsletter } from "./subscribe";

export default function Newsletter({ title, description }) {
  const [message, action, pending] = useActionState(subscribeNewsletter, "");
  return <section className="home-newsletter" aria-labelledby="newsletter-title">
    <div><h2 id="newsletter-title">{title}</h2>{description && <p>{description}</p>}</div>
    <form action={action}>
      <div>
        <input aria-label="شماره موبایل" name="phone" placeholder="شماره موبایل" type="tel" dir="ltr" autoComplete="tel" required maxLength={32} />
        <button className="button button-primary" disabled={pending}>{pending ? "در حال ثبت…" : "عضویت پیامکی"}</button>
      </div>
      <label><input type="checkbox" name="consent" required /> با دریافت پیامک اخبار و تخفیف‌های مستربایک موافقم.</label>
      {message && <p role="status">{message}</p>}
    </form>
  </section>;
}
