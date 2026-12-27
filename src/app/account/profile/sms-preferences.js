"use client";

import { useState } from "react";

export default function SmsPreferences({ preferences }) {
  const [busy, setBusy] = useState(false);
  const [message, show] = useState("");
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    show("");
    try {
      const response = await fetch("/api/account/sms-preferences", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminders: data.has("reminders"), marketing: data.has("marketing") }),
      });
      if (!response.ok) throw new Error();
      show({ text: "ترجیحات پیامکی ذخیره شد." });
    } catch { show({ error: true, text: "ذخیرهٔ ترجیحات انجام نشد." }); }
    finally { setBusy(false); }
  }
  return <form className="account-form" onSubmit={save} onChange={() => show("")}>
    <label className="preference-row"><input disabled={busy} name="reminders" type="checkbox" defaultChecked={preferences.reminders} />یادآوری سبد خرید</label>
    <label className="preference-row"><input disabled={busy} name="marketing" type="checkbox" defaultChecked={preferences.marketing} />اطلاع‌رسانی پیشنهادها و پیام‌های تبلیغاتی</label>
    <button className="button button-primary" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ ترجیحات"}</button>
    {message && <p className={message.error ? "account-error" : "account-message"} role={message.error ? "alert" : "status"}>{message.text}</p>}
  </form>;
}
