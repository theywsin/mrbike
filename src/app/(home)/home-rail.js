"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/store-icon";

function AutoRail({ label, className, children }) {
  const rail = useRef(null);

  useEffect(() => {
    const row = rail.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    let visible = false;
    let hovering = false;
    let pressed = false;

    function schedule() {
      clearTimeout(timer);
      if (!visible || document.hidden || reduced.matches || hovering || pressed || row.matches(":focus-within")) return;
      timer = setTimeout(() => {
        const end = row.scrollWidth - row.clientWidth;
        if (end < 2) return;
        const step = row.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap);
        // In RTL, the start is zero and advancing moves toward negative offsets.
        const offset = Math.abs(row.scrollLeft);
        row.scrollTo({ left: offset >= end - 1 ? 0 : -Math.min(end, offset + step), behavior: "smooth" });
        schedule();
      }, 4500);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(row);
    const resize = new ResizeObserver(schedule);
    resize.observe(row);
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    row.addEventListener("scroll", schedule, options);
    row.addEventListener("pointerenter", event => { hovering = event.pointerType === "mouse"; schedule(); }, options);
    row.addEventListener("pointerleave", () => { hovering = false; schedule(); }, options);
    row.addEventListener("pointerdown", () => { pressed = true; schedule(); }, options);
    function release() {
      if (pressed) { pressed = false; schedule(); }
    }
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    row.addEventListener("focusin", schedule, options);
    row.addEventListener("focusout", () => { clearTimeout(timer); timer = setTimeout(schedule, 0); }, options);
    document.addEventListener("visibilitychange", schedule, options);
    reduced.addEventListener("change", schedule, options);
    return () => {
      clearTimeout(timer);
      controller.abort();
      observer.disconnect();
      resize.disconnect();
    };
  }, [children]);

  return <div ref={rail} className={`home-rail ${className}`} role="group" aria-label={label}>{children}</div>;
}

export default function HomeRail(props) {
  return ["product-grid", "category-grid"].includes(props.className) ? <AutoRail {...props} /> : <ControlledRail {...props} />;
}

function ControlledRail({ label, className, children }) {
  const rail = useRef(null);
  const progress = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const row = rail.current;
    const bar = progress.current;
    function measure() {
      // In an RTL scroller the first card is at zero and the rest have negative offsets.
      const end = row.scrollWidth - row.clientWidth;
      const offset = Math.max(0, Math.min(end, -row.scrollLeft));
      const previous = offset > 1;
      const next = end - offset > 1;
      bar.style.transform = `scaleX(${(row.clientWidth + offset) / (row.scrollWidth || 1)})`;
      setEdges((old) => old.previous === previous && old.next === next ? old : { previous, next });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    for (const card of row.children) observer.observe(card);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [children]);

  function move(forward) {
    const row = rail.current;
    const start = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingInlineStart);
    const cards = Array.from(row.children);
    if (!forward) cards.reverse();
    const target = cards.find((card) => {
      const delta = card.getBoundingClientRect().right - start;
      return forward ? delta < -1 : delta > 1;
    });
    if (target) row.scrollBy({ left: target.getBoundingClientRect().right - start });
  }

  return <>
    <div ref={rail} className={`home-rail ${className}`} role="group" aria-label={label}>
      {children}
    </div>
    <div className="home-rail-controls" hidden={!edges.previous && !edges.next}>
      <button type="button" aria-label={`قبلی در ${label}`} aria-disabled={!edges.previous}
        onClick={() => edges.previous && move(false)}><Icon name="chevron" size={18} /></button>
      <span aria-hidden="true"><i ref={progress} /></span>
      <button type="button" aria-label={`بعدی در ${label}`} aria-disabled={!edges.next}
        onClick={() => edges.next && move(true)}><Icon name="chevron" size={18} /></button>
    </div>
  </>;
}
