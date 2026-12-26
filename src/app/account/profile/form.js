"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfileForm({ initialName }) {
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const router = useRouter();

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setMessage({ error: true, text: result.code === "INVALID_NAME" ? "نام معتبر وارد کنید." : "ذخیرهٔ نام ممکن نشد. دوباره تلاش کنید." });
        return;
      }
      setSaved(result.name);
      setName(result.name);
      setMessage({ text: "نام شما ذخیره شد." });
      router.refresh();
    } catch {
      setMessage({ error: true, text: "ذخیرهٔ نام ممکن نشد. دوباره تلاش کنید." });
    } finally {
      setBusy(false);
    }
  }

  return <form className="account-form" onSubmit={submit}>
    <label>نام نمایشی<input name="name" dir="auto" autoComplete="name" required maxLength={100} disabled={busy}
      value={name} onChange={(event) => { setName(event.target.value); setMessage(null); }}
      aria-describedby={message?.error ? "profile-message" : undefined} /></label>
    <button className="button button-primary" disabled={busy || name.trim() === saved}>
      {busy ? "در حال ذخیره…" : "ذخیره نام"}
    </button>
    {message && <p id="profile-message" className={message.error ? "account-error" : "account-message"}
      role={message.error ? "alert" : "status"}>{message.text}</p>}
  </form>;
}
