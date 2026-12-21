"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "./store-icon";

export default function QuickSearch() {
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
        if (response.ok) setResult({ query: term, products: (await response.json()).products });
      } catch { /* The full search form is still available. */ }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, open]);

  const suggestions = result.query === term ? result.products : [];
  return <div className="quick-search" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
    <form action="/search" role="search">
      <input type="search" aria-label="جست‌وجوی سریع محصولات" placeholder="نام، برند یا کد کالا" maxLength={100}
        value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} name="q" dir="auto" />
      <button type="submit" className="button button-primary"><Icon name="search" size={18} />جست‌وجو</button>
    </form>
    {open && suggestions.length > 0 && <ul aria-label="پیشنهادهای جست‌وجو">
      {suggestions.map(({ slug, title, brand }) => <li key={slug}>
        <Link href={`/product/${encodeURIComponent(slug)}`} onClick={() => setOpen(false)}>{title}{brand && <small>{brand}</small>}</Link>
      </li>)}
    </ul>}
  </div>;
}
