"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const errors = {
  INVALID_INPUT: "نوع درخواست و دلیل را بررسی کنید.",
  RETURN_NOT_ELIGIBLE: "این سفارش در حال حاضر امکان ثبت درخواست ندارد.",
  RETURN_ALREADY_EXISTS: "برای این سفارش قبلاً درخواست ثبت شده است.",
  NOT_FOUND: "درخواست در حال حاضر قابل لغو نیست.",
};

export default function ReturnForm({ orderId, requestId }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestId ? { action: "cancel", id: requestId } : { action: "create", orderId, ...fields }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const { code } = await response.json();
        throw new Error(code);
      }
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(errors[error.message] ?? "عملیات انجام نشد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="account-form" onSubmit={submit}>
    {!requestId && <>
      <label>نوع درخواست<select name="kind"><option value="return">مرجوعی</option><option value="exchange">تعویض</option></select></label>
      <label>دلیل درخواست<textarea name="reason" minLength={10} maxLength={1000} rows={3} required /></label>
    </>}
    <button className={`button ${requestId ? "account-secondary" : "button-primary"}`} disabled={busy}>
      {busy ? "در حال ثبت…" : requestId ? "لغو درخواست" : "ثبت درخواست"}
    </button>
    {message && <p className="account-error" role="alert">{message}</p>}
  </form>;
}
