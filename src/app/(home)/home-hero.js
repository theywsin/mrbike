"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import bike from "@/art/trail-bike.webp";
import drive from "@/art/drive.webp";
import "./showcase.css";
import { Icon } from "@/components/store-icon";

const fallback = [
  ["هر مسیر، یک ماجرا", "دوچرخه و تجهیزات برای شهر و کوهستان", "/shop", "خرید از فروشگاه"],
  ["قطعهٔ مناسب را پیدا کن", "جست‌وجو با نام، برند یا کد کالا", "/search", "جست‌وجوی محصولات"],
  ["چه دوچرخه‌ای بخرم؟", "از انتخاب سایز تا نگهداری دوچرخه", "/guide", "راهنمای خرید"],
].map(([title, description, href, action_label]) => ({ id: href, title, description, href, action_label }));

const digits = new Intl.NumberFormat("fa-IR");
function countdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return [
    [Math.floor(seconds / 86400), "روز"],
    [Math.floor(seconds / 3600) % 24, "ساعت"],
    [Math.floor(seconds / 60) % 60, "دقیقه"],
    [seconds % 60, "ثانیه"],
  ].map(([value, unit]) => `${digits.format(value)} ${unit}`).join(" · ");
}

export default function HomeHero({ campaigns, slideSeconds = 0 }) {
  const [selectedId, select] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const startTouch = useRef(null);
  const [hovered, hover] = useState(false);
  const [focused, focus] = useState(false);
  const [stopped, stop] = useState(false);
  const paused = hovered || focused || stopped;
  const timed = campaigns.some((campaign) => campaign.remaining_ms !== null);
  useEffect(() => {
    if (!timed) return;
    const start = performance.now();
    const timer = setInterval(() => setElapsed(performance.now() - start), 1000);
    return () => clearInterval(timer);
  }, [timed]);

  const active = campaigns.filter((campaign) => campaign.remaining_ms === null || campaign.remaining_ms > elapsed);
  const slides = active.length ? active : fallback;
  const slide = slides.find(({ id }) => id === selectedId) ?? slides[0];
  const remaining = slide.remaining_ms == null ? null : slide.remaining_ms - elapsed;
  const nextId = slides[(slides.indexOf(slide) + 1) % slides.length].id;
  useEffect(() => {
    if (!slideSeconds || paused || slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => select(nextId), slideSeconds * 1000);
    return () => clearTimeout(timer);
  }, [nextId, paused, slideSeconds, slides.length]);

  const artwork = slide === fallback[0] ? bike : slide === fallback[1] ? drive : null;
  function swipe(event) {
    const start = startTouch.current;
    startTouch.current = null;
    if (!start || slides.length < 2) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) < 52 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = slides.indexOf(slide) + (dx > 0 ? 1 : -1);
    select(slides[(next + slides.length) % slides.length].id);
  }

  return <section className="hero" data-scene={artwork ? "studio" : "photo"} aria-label="معرفی مستربایک"
    onPointerEnter={event => hover(event.pointerType === "mouse")} onPointerLeave={() => hover(false)} onFocus={() => focus(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) focus(false); }}
    onTouchStart={(event) => { startTouch.current = event.touches.length === 1 ? event.touches[0] : null; }}
    onTouchCancel={() => { startTouch.current = null; }} onTouchEnd={swipe}
    style={slide.image_key ? { "--hero-image": `url("/api/media/${slide.image_key}")` } : undefined}>
    <div className="store-container hero-inner">
      <div className="hero-copy">
        <p className="hero-brand">فروشگاه تخصصی دوچرخه</p>
        <div aria-live="polite" className="hero-message">
          <h1 className="hero-title">{slide === fallback[0] ? <>هر مسیر، <span>یک ماجرا</span></> : slide.title}</h1>
          <p className="hero-description">{slide.description}</p>
          {artwork && <div className="hero-stage" aria-hidden="true">
            <div className="studio-arcs" />
            <Image className="studio-model" src={artwork} alt="" unoptimized
              loading="eager" fetchPriority={artwork === bike ? "high" : "auto"} draggable={false} />
          </div>}
          <div className="hero-actions">
            <Link href={slide.href} className="button button-primary">{slide.action_label} <Icon name="arrow" size={20} /></Link>
            {slide === fallback[0] && <Link className="hero-guide" href="/guide">راهنمای خرید <Icon name="chevron" size={16} /></Link>}
          </div>
        </div>
        {remaining !== null && <p className="hero-countdown"><span>تا پایان کمپین</span> <bdi>{countdown(remaining)}</bdi></p>}
        {slides.length > 1 && <div className="hero-slide-controls" role="group" aria-label="انتخاب بنر">
          {slideSeconds > 0 && <button className="hero-pause" type="button" aria-label={stopped ? "ادامهٔ حرکت بنرها" : "توقف حرکت بنرها"}
            onClick={() => stop(!stopped)}><span aria-hidden="true">{stopped ? "▶" : "Ⅱ"}</span></button>}
          {slides.map(({ id, title }) => <button key={id} type="button" aria-label={title}
            aria-pressed={id === slide.id} onClick={() => select(id)} />)}
        </div>}
      </div>
    </div>
  </section>;
}
