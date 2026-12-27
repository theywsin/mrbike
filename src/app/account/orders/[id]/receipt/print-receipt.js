"use client";

export default function PrintReceipt({ label = "چاپ یا ذخیرهٔ PDF" }) {
  return <button type="button" className="button button-primary" onClick={() => window.print()}>
    {label}
  </button>;
}
