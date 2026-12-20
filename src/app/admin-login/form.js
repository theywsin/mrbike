"use client";

import { useState } from "react";

export default function AdminLoginForm({ logout = false }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(logout ? "/api/auth/sign-out" : "/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (response.ok) return window.location.assign(logout ? "/admin-login" : "/admin");
      setMessage(response.status === 429 ? "تلاش‌های زیادی انجام شده است. کمی بعد دوباره امتحان کنید."
        : response.status === 401 ? "نام کاربری یا رمز عبور اشتباه است."
          : "انجام درخواست ممکن نشد. دوباره تلاش کنید.");
    } catch {
      setMessage("ارتباط با فروشگاه برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className={logout ? "" : "manager-login-form"}>
    {!logout && <>
      <label>نام کاربری
        <input dir="ltr" name="username" autoComplete="username" required maxLength={32} />
      </label>
      <div className="manager-login-password">
        <label htmlFor="manager-password">رمز عبور</label>
        <div>
          <input id="manager-password" dir="ltr" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required maxLength={128} />
          <button type="button" onClick={() => setVisible(!visible)}>{visible ? "پنهان کردن" : "نمایش"}</button>
        </div>
      </div>
    </>}
    <button className="rounded bg-[#c92c1e] px-4 py-2 text-white disabled:opacity-60" disabled={busy}>
      {logout ? "خروج از مدیریت" : busy ? "در حال ورود…" : "ورود به پنل"}
    </button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
