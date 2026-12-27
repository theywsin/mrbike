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
      show("ترجیحات پیامکی ذخیره شد.");
    } catch { show("ذخیرهٔ ترجیحات انجام نشد."); }
    finally { setBusy(false); }
  }
  return <form className="account-form" onSubmit={save}>
    <label className="admin-check"><input name="reminders" type="checkbox" defaultChecked={preferences.reminders} />یادآوری سبد خرید</label>
    <label className="admin-check"><input name="marketing" type="checkbox" defaultChecked={preferences.marketing} />اطلاع‌رسانی پیشنهادها و پیام‌های تبلیغاتی</label>
    <button className="button button-primary" disabled={busy}>ذخیرهٔ ترجیحات</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
