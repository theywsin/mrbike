"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RevokeSession({ id }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function revoke() {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/account/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok && response.status !== 404) throw new Error();
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <button className="button account-secondary" type="button" onClick={revoke} disabled={busy}>
      {busy ? "در حال خروج…" : "خروج از این نشست"}
    </button>
    {error && <p className="account-error" role="alert">بستن نشست ممکن نشد. دوباره تلاش کنید.</p>}
  </div>;
}
