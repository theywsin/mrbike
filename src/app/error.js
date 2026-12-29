"use client";

import { RideArt } from "@/components/ride-art";

export default function StoreError({ reset }) {
  return <div className="store-container page-shell state-page"><RideArt name="barrier" /><h2 className="page-title">خطا در نمایش صفحه</h2><p>چند لحظهٔ دیگر دوباره تلاش کنید.</p><button className="button button-primary" onClick={reset}>تلاش دوباره</button></div>;
}
