"use client";

export default function PrintReceipt() {
  return <button type="button" className="button button-primary" onClick={() => window.print()}>
    چاپ یا ذخیرهٔ PDF
  </button>;
}
