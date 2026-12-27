"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { asciiDigits, normalizePhone, localPhone } from "./phone";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return <div>
    <button className="button account-secondary" type="button" disabled={busy} onClick={async () => {
      setBusy(true);
      setError(false);
      try {
        const response = await fetch("/api/auth/sign-out", { method: "POST" });
        if (!response.ok) throw new Error();
        router.replace("/login");
        router.refresh();
      } catch {
        setError(true);
        setBusy(false);
      }
    }}>{busy ? "در حال خروج…" : "خروج از حساب"}</button>
    {error && <p className="account-error" role="alert">خروج انجام نشد. دوباره تلاش کنید.</p>}
  </div>;
}

const fields = [
  ["recipient", "نام گیرنده", 120, "name"],
  ["phone", "موبایل گیرنده", 24, "tel"],
  ["province", "استان", 80, "address-level1"],
  ["city", "شهر", 80, "address-level2"],
  ["postal_code", "کد پستی", 10, "postal-code"],
];

const subscribe = () => () => {};

export function AddressManager({ addresses, firstCheckoutPhone, shipping }) {
  const router = useRouter();
  // The initial checkout form is server-rendered. Wait for the submit handler.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [editing, setEditing] = useState(firstCheckoutPhone ? { phone: firstCheckoutPhone } : null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(null);

  async function save(method, body) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await fetch("/api/account/addresses", {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!result.ok) {
        const response = await result.json().catch(() => ({}));
        if (result.status === 401) {
          const checkoutLogin = shipping ? `/login?next=checkout&shipping=${shipping}` : "/login?next=checkout";
          router.replace(firstCheckoutPhone ? checkoutLogin : "/login");
          router.refresh();
          return;
        }
        setError(response.code === "INVALID_INPUT" ? "اطلاعات نشانی و کد پستی ۱۰ رقمی را بررسی کنید." : "ثبت تغییرات انجام نشد.");
        return;
      }
      if (firstCheckoutPhone) {
        setMessage("نشانی ثبت شد. در حال آماده‌سازی سفارش…");
        router.refresh();
        return;
      }
      setEditing(null);
      setRemoving(null);
      setMessage(method === "DELETE" ? "نشانی حذف شد." : "نشانی ذخیره شد.");
      router.refresh();
    } catch {
      setError("ارتباط قطع شد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    {!firstCheckoutPhone && !editing && <div className="account-actions">
      <button className="button button-primary" type="button" disabled={busy} onClick={() => { setEditing({}); setRemoving(null); setError(""); setMessage(""); }}>افزودن نشانی</button>
    </div>}
    {message && <p className="account-message" role="status">{message}</p>}
    {error && !editing && <p className="account-error" role="alert">{error}</p>}
    {editing && <form method="post" className="account-form address-form" key={editing.id ?? "new"} onSubmit={(event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const invalid = !normalizePhone(values.phone) ? "phone" : !/^\d{10}$/.test(asciiDigits(values.postal_code)) ? "postal_code" : null;
      if (invalid) {
        const input = event.currentTarget.elements.namedItem(invalid);
        input.setCustomValidity(invalid === "phone" ? "شمارهٔ موبایل معتبر وارد کنید." : "کد پستی باید ۱۰ رقم باشد.");
        input.reportValidity();
        return;
      }
      save(editing.id ? "PATCH" : "POST", { ...values, id: editing.id });
    }}>
      {!firstCheckoutPhone && <h2 className="address-wide">{editing.id ? "ویرایش نشانی" : "نشانی جدید"}</h2>}
      {fields.map(([name, label, maxLength, autoComplete]) => {
        const numeric = name === "phone" || name === "postal_code";
        return <label key={name}>{label}<input name={name} defaultValue={name === "phone" ? localPhone(editing.phone) : editing[name]}
          autoFocus={!firstCheckoutPhone && name === "recipient"} onInput={event => event.currentTarget.setCustomValidity("")}
          maxLength={maxLength} autoComplete={autoComplete} inputMode={numeric ? "numeric" : undefined} dir={numeric ? "ltr" : undefined} required /></label>;
      })}
      <label className="address-wide">نشانی کامل<textarea name="street_address" defaultValue={editing.street_address} maxLength={500} autoComplete="street-address" rows={3} required /></label>
      {error && <p className="account-error address-wide" role="alert">{error}</p>}
      <div className="account-actions address-wide">
        <button type="submit" className="button button-primary" disabled={!ready || busy || Boolean(firstCheckoutPhone && message)}>{firstCheckoutPhone ? "ذخیره و ادامهٔ خرید" : "ذخیرهٔ نشانی"}</button>
        {!firstCheckoutPhone && <button className="button account-secondary" type="button" disabled={busy} onClick={() => { setEditing(null); setError(""); }}>انصراف</button>}
      </div>
    </form>}
    {!addresses.length && !editing && <p className="empty-message">هنوز نشانی ثبت نکرده‌اید.</p>}
    {!editing && <ul className="account-list">
      {addresses.map((entry) => <li key={entry.id} className="account-panel">
        <h2>{entry.recipient}</h2>
        <p>{entry.province}، {entry.city}، {entry.street_address}</p>
        <p>کد پستی <bdi dir="ltr">{entry.postal_code}</bdi> · موبایل <bdi dir="ltr">{localPhone(entry.phone)}</bdi></p>
        {removing === entry.id ? <div className="account-actions">
          <span>این نشانی حذف شود؟</span>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => save("DELETE", { id: entry.id })}>حذف نشانی</button>
          <button type="button" className="button account-secondary" disabled={busy} onClick={() => setRemoving(null)}>انصراف</button>
        </div> : <div className="account-actions">
          <button type="button" className="account-text-button" disabled={busy} onClick={() => { setEditing(entry); setRemoving(null); setMessage(""); setError(""); }}>ویرایش</button>
          <button type="button" disabled={busy} onClick={() => { setRemoving(entry.id); setEditing(null); setError(""); }} className="button account-secondary">حذف</button>
        </div>}
      </li>)}
    </ul>}
  </>;
}
