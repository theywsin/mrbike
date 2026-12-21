"use client";

import { useActionState } from "react";
import { subscribeNewsletter } from "./subscribe";

export default function Newsletter() {
  const [message, action, pending] = useActionState(subscribeNewsletter, "");
  return <section className="home-newsletter" aria-labelledby="newsletter-title">
    <div><h2 id="newsletter-title">خبرنامهٔ مستربایک</h2><p>برای دریافت خبرهای فروشگاه و مطالب تازه عضو شوید.</p></div>
    <form action={action}>
      <div>
        <input aria-label="آدرس ایمیل" name="email" placeholder="آدرس ایمیل" type="email" dir="ltr" autoComplete="email" required maxLength={254} />
        <button className="button button-primary" disabled={pending}>{pending ? "در حال ثبت…" : "عضویت در خبرنامه"}</button>
      </div>
      {message && <p role="status">{message}</p>}
    </form>
  </section>;
}
