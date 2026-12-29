"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Price } from "./store-price";
import "./quick-search.css";
import { Icon } from "./store-icon";

export default function QuickSearch({ placeholder = "جست‌وجوی کالا، برند یا کد…" }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState({ query: "", products: [] });
  const [open, setOpen] = useState(false);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2 || !open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/catalog/suggestions?${new URLSearchParams({ q: term })}`, { signal: controller.signal });
        if (response.ok) setResult({ ...(await response.json()), query: term });
      } catch { /* The full search form is still available. */ }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, open]);

  const suggestions = result.query === term ? result.products : [];
  const correction = result.query === term ? result.correction : null;
  const visible = open && (suggestions.length > 0 || Boolean(correction));
  function handleKey(event) {
    if (!visible) return;
    const field = event.currentTarget.querySelector("input");
    const items = Array.from(event.currentTarget.querySelectorAll("li a"));
    if (event.key === "Escape") {
      event.preventDefault();
      field.focus();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const index = event.target === field && direction < 0 ? items.length : items.indexOf(event.target);
      (items[index + direction] ?? field).focus();
    }
  }

  return <div className="quick-search" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={handleKey}>
    <form action="/search" role="search">
      <input type="search" enterKeyHint="search" autoComplete="off" aria-describedby={visible ? "suggestion-help" : undefined} aria-label="جست‌وجوی سریع محصولات" placeholder={placeholder} maxLength={100}
        value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} name="q" dir={query ? "auto" : "rtl"} />
      <button type="submit" aria-label="جست‌وجو" className="button button-primary"><Icon name="search" size={18} />جست‌وجو</button>
    </form>
    <span role="status" id="suggestion-help" className="sr-only">
      {visible && "پیشنهادها آماده‌اند. با کلیدهای بالا و پایین بین آن‌ها حرکت کنید."}
    </span>
    {visible && <ul aria-label="پیشنهادهای جست‌وجو">
      {correction && <li><Link href={`/search?${new URLSearchParams({ q: correction })}`} onClick={() => setOpen(false)}>
        منظورتان <bdi>{correction}</bdi> بود؟
      </Link></li>}
      {suggestions.map(({ slug, title, price, available, variant_id }) => <li key={slug}>
        <Link href={`/product/${encodeURIComponent(slug)}` + (variant_id ? "?variant=" + variant_id : "")} onClick={() => setOpen(false)}>
          <span>{title}</span><small>{available ? <Price rial={price} /> : "ناموجود"}</small>
        </Link>
      </li>)}
    </ul>}
  </div>;
}
