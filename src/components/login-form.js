"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { asciiDigits, localPhone, normalizePhone } from "./phone";
import StoreProgress from "./store-progress";
import { number } from "./store-format";

const messages = {
  INVALID_INPUT: "شمارهٔ موبایل یا کد واردشده معتبر نیست.",
  OTP_EXPIRED: "مهلت این کد تمام شده است. کد جدید بگیرید.",
  TOO_MANY_ATTEMPTS: "سقف تلاش برای این کد تمام شده است. کد جدید بگیرید.",
  INVALID_OTP: "کد واردشده درست نیست.",
  RATE_LIMIT: "تعداد درخواست‌ها زیاد است. کمی صبر کنید.",
  UNAVAILABLE: "سرویس ورود موقتاً در دسترس نیست. دوباره تلاش کنید.",
};

export default function LoginForm({ destination, checkout }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [code, setCode] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const deadline = useRef(0);
  const phoneField = useRef(null);
  const otpField = useRef(null);

  useEffect(() => { if (confirmed && !busy) otpField.current?.focus(); }, [confirmed, busy]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  function startCooldown(seconds) {
    deadline.current = Date.now() + seconds * 1000;
    setRemaining(seconds);
  }

  async function submit(event, verifying) {
    event?.preventDefault();
    if (busy) return;

    const phoneNumber = confirmed || normalizePhone(phone);
    const cleanCode = asciiDigits(code).trim();
    if (!phoneNumber || (verifying && !/^\d{6}$/.test(cleanCode))) {
      setMessage(verifying ? "کد ۶ رقمی را وارد کنید." : "شمارهٔ موبایل معتبر وارد کنید.");
      return;
    }

    setBusy(true);
    setInfo("");
    setMessage("");
    try {
      const result = await fetch(`/api/auth/phone-number/${verifying ? "verify" : "send-otp"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(verifying ? { phoneNumber, code: cleanCode } : { phoneNumber }),
      });
      const data = await result.json();
      if (!result.ok) {
        const retry = Number(result.headers.get("Retry-After"));
        if (result.status === 429 && retry > 0) startCooldown(retry);
        setMessage(messages[data.code] ?? (verifying ? "کد معتبر نیست یا مهلت آن تمام شده است." : messages.UNAVAILABLE));
        return;
      }
      if (verifying) {
        router.replace(destination);
        router.refresh();
        return;
      }
      setConfirmed(phoneNumber);
      setCode("");
      setInfo("درخواست ارسال کد پذیرفته شد.");
      startCooldown(60);
    } catch {
      setMessage(messages.UNAVAILABLE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form noValidate className="account-form" onSubmit={(event) => submit(event, Boolean(confirmed))}>
      <header>
        <p className="login-step">{confirmed ? "مرحلهٔ ۲ از ۲" : "مرحلهٔ ۱ از ۲"}</p>
        <h1>{confirmed ? "تأیید شمارهٔ موبایل" : checkout ? "ورود برای ادامهٔ خرید" : "ورود یا ثبت‌نام"}</h1>
        <p className="login-hint">{confirmed
          ? <>کد ۶ رقمی ارسال‌شده به <bdi dir="ltr">{localPhone(confirmed)}</bdi> را وارد کنید.</>
          : "برای دریافت کد ورود، شمارهٔ موبایل خود را وارد کنید."}</p>
      </header>
      {confirmed ? <>
        <label>کد یک‌بارمصرف
          <span className="otp-slots" dir="ltr"><input ref={otpField} disabled={busy} aria-invalid={Boolean(message)} aria-describedby={message ? "login-error" : undefined} pattern="[0-9]{6}" name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => { setMessage(""); setCode(asciiDigits(event.target.value).replace(/\D/g, "").slice(0, 6)); }} required />
          <span className="otp-digits" aria-hidden="true">{Array.from({ length: 6 }, (_, index) =>
            <span key={index} data-current={index === Math.min(code.length, 5)}>{code[index] ?? ""}</span>)}</span>
          </span>
        </label>
        <small>این کد تا ۵ دقیقه اعتبار دارد.</small>
      </> : <label>شمارهٔ موبایل
        <input ref={phoneField} disabled={busy} aria-invalid={Boolean(message)} aria-describedby={message ? "login-error" : undefined} name="phone" type="tel" inputMode="tel" enterKeyHint="go" dir="ltr" autoComplete="tel-national" placeholder="۰۹۱۲۳۴۵۶۷۸۹" maxLength={24} value={phone} onChange={(event) => { setPhone(event.target.value); setMessage(""); }} required />
      </label>}
      {message && <p id="login-error" className="account-error" role="alert">{message}</p>}
      {info && <p className="sr-only" role="status">{info}</p>}
      <button className="button button-primary" type="submit" disabled={busy || (!confirmed && remaining > 0)}>
        {busy ? <StoreProgress>در حال انجام…</StoreProgress> : confirmed ? "تأیید و ورود" : remaining ? `ارسال کد تا ${number(remaining)} ثانیهٔ دیگر` : "دریافت کد ورود"}
      </button>
      {confirmed && <div className="account-actions">
        <button type="button" className="account-text-button" disabled={busy || remaining > 0} onClick={() => submit(null, false)}>
          {remaining ? `ارسال مجدد تا ${number(remaining)} ثانیهٔ دیگر` : "ارسال مجدد کد"}
        </button>
        <button type="button" className="account-text-button" disabled={busy} onClick={() => {
          setConfirmed(""); setCode(""); setMessage(""); setInfo(""); startCooldown(0);
          requestAnimationFrame(() => phoneField.current?.select());
        }}>تغییر شماره</button>
      </div>}
    </form>
  );
}
