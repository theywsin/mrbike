"use client";

import { useSyncExternalStore } from "react";

const event = "mrbike-theme";
const subscribe = (notify) => {
  const sync = (change) => {
    if (change.key !== event && change.key !== null) return;
    document.documentElement.dataset.theme = change.newValue === "dark" ? "dark" : "light";
    notify();
  };
  window.addEventListener(event, notify);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(event, notify);
    window.removeEventListener("storage", sync);
  };
};
const getDark = () => document.documentElement.dataset.theme === "dark";

export default function StoreTheme() {
  const dark = useSyncExternalStore(subscribe, getDark, () => false);
  return <button type="button" className="theme-toggle" role="switch" aria-checked={dark}
    aria-label="حالت تاریک" onClick={() => {
      const theme = getDark() ? "light" : "dark";
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem(event, theme); } catch {}
      window.dispatchEvent(new Event(event));
    }}>
    <span className="theme-sky" aria-hidden="true"><span className="theme-orb" /><span className="theme-stars">✦ ·</span><span className="theme-cloud">☁</span></span>
  </button>;
}
