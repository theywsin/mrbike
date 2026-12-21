"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/store-icon";

const slides = [
  ["همیشه یک قدم جلوتر", "دوچرخه، قطعات و تجهیزات دوچرخه‌سواری", "/shop", "مشاهدهٔ فروشگاه"],
  ["برای هر مسیر آماده شو", "تجهیزات و قطعات متناسب با سبک دوچرخه‌سواری‌ات را پیدا کن.", "/search", "جست‌وجوی محصولات"],
  ["دوچرخهٔ مناسب خودت را پیدا کن", "راهنمای انتخاب سایز، تجهیزات و نگهداری دوچرخه.", "/guide", "راهنمای خرید"],
];

export default function HomeHero() {
  const [index, setIndex] = useState(0);
  const [title, description, href, action] = slides[index];
  return <section className="hero" aria-label="معرفی مستربایک">
    <div className="store-container hero-inner"><div className="hero-copy">
      <h1>مستر<span>بایک</span></h1>
      <div aria-live="polite">
        <p className="hero-title">{title}</p>
        <p className="hero-description">{description}</p>
        <Link href={href} className="button button-primary store-glow">{action} <Icon name="arrow" size={20} /></Link>
      </div>
      <div className="hero-slide-controls" aria-label="انتخاب بنر">
        {slides.map(([label], position) => <button key={label} type="button" aria-label={label}
          aria-pressed={position === index} onClick={() => setIndex(position)} />)}
      </div>
    </div></div>
  </section>;
}
