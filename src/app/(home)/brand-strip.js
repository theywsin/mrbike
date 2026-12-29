"use client";

import { useEffect, useRef } from "react";

export default function BrandStrip({ label, children }) {
  const view = useRef(null);
  useEffect(() => {
    const row = view.current;
    const track = row.firstElementChild;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let motion;
    function update() {
      motion?.cancel();
      if (reduced.matches || row.matches(":focus-within, :hover") || row.scrollLeft) return;
      const travel = track.offsetWidth - row.clientWidth;
      if (Math.abs(travel) < 2) return;
      motion = track.animate([{ transform: "translateX(0)" }, { transform: "translateX(" + travel + "px)" }],
        { duration: Math.max(4500, Math.abs(travel) * 32), iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    }
    const observer = new ResizeObserver(update);
    observer.observe(row);
    observer.observe(track);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    row.addEventListener("pointerenter", () => motion?.pause(), options);
    row.addEventListener("pointerleave", () => { if (!row.matches(":focus-within") && !row.scrollLeft) motion?.play(); }, options);
    row.addEventListener("focusin", () => motion?.cancel(), options);
    row.addEventListener("focusout", update, options);
    reduced.addEventListener("change", update, options);
    return () => { motion?.cancel(); observer.disconnect(); controller.abort(); };
  }, []);
  return <div className="brand-strip">
    <div ref={view} className="brand-window" role="group" aria-label={label}>
      <div className="home-brands">{children}</div>
    </div>
  </div>;
}
