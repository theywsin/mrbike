"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/store-icon";

export default function HomeRail({ label, className, children }) {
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
