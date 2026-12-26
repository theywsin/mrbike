"use client";

import { useRef, useState } from "react";
import { number } from "./store-format";

export default function ProductFeedbackForm({ productId, kind }) {
  const review = kind === "review";
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    pending.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/catalog/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, kind, body: fields.get("body"), rating: Number(fields.get("rating")) }),
      });
      if (response.ok) {
        form.reset();
        setMessage({ text: "ثبت شد و پس از بررسی فروشگاه نمایش داده می‌شود." });
      } else {
        const { code } = await response.json();
        const errors = {
          DUPLICATE: review ? "برای این محصول قبلاً دیدگاه ثبت کرده‌اید." : "یک پرسش در انتظار بررسی دارید.",
          INVALID_INPUT: "متن باید بین ۵ تا ۱۰۰۰ نویسه باشد. برای دیدگاه یک امتیاز انتخاب کنید.",
          UNAUTHORIZED: "برای ثبت، دوباره وارد حساب کاربری شوید.",
        };
        setMessage({ error: true, text: errors[code] ?? "ثبت انجام نشد. دوباره تلاش کنید." });
      }
    } catch {
      setMessage({ error: true, text: "ثبت انجام نشد. دوباره تلاش کنید." });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <form className="account-form feedback-form" onSubmit={submit} aria-busy={busy}>
    {review && <fieldset className="feedback-rating">
      <legend>امتیاز شما از ۵</legend>
      <div>{[1, 2, 3, 4, 5].map((rating) => <label key={rating}>
        <input type="radio" name="rating" value={rating} required />
        <span>{number(rating)}</span>
      </label>)}</div>
    </fieldset>}
    <label>{review ? "متن دیدگاه" : "متن پرسش"}
      <textarea name="body" rows={3} minLength={5} maxLength={1000} required aria-describedby={`${kind}-body-help`} />
    </label>
    <small id={`${kind}-body-help`}>۵ تا ۱۰۰۰ نویسه. شمارهٔ تماس یا اطلاعات شخصی وارد نکنید.</small>
    <button className="button button-primary" disabled={busy}>{busy ? "در حال ثبت…" : review ? "ثبت دیدگاه" : "ثبت پرسش"}</button>
    {message && <p role={message.error ? "alert" : "status"} className={message.error ? "account-error" : ""}>{message.text}</p>}
  </form>;
}
