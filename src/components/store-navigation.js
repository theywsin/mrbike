"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import StoreTheme from "./store-theme";
import { Icon } from "./store-icon";

const links = [
  ["/", "صفحهٔ اصلی"],
  ["/shop", "فروشگاه"],
  ["/#categories", "دسته‌بندی‌ها"],
  ["/#journal", "مجله و آموزش"],
  ["/guide", "راهنمای خرید"],
];

export default function StoreNavigation() {
  const pathname = usePathname();
  const menu = useRef(null);
  const toggle = useRef(null);
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const closeMenu = () => menu.current?.close();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog/categories", { signal: controller.signal }).then(async (response) => {
      if (response.ok) setCategories((await response.json()).categories);
    }).catch(() => { /* The main navigation is still available. */ });
    const desktop = window.matchMedia("(min-width: 1024px)");
    function closeOnDesktop(event) {
      if (event.matches) menu.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => { controller.abort(); desktop.removeEventListener("change", closeOnDesktop); };
  }, []);
  const navLinks = () => links.map(([href, label]) => {
    const active = pathname === href || (href === "/shop" && /^\/(shop|product)\//.test(pathname));
    return <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={closeMenu}>{label}</Link>;
  });
  const categoryMenu = useRef(null);
  const roots = categories.filter(({ parent_slug }) => !parent_slug);
  const renderCategory = ({ slug, name }) => <Link key={slug} href={`/shop/${encodeURIComponent(slug)}`}
    onClick={() => { closeMenu(); if (categoryMenu.current) categoryMenu.current.open = false; }}>{name}</Link>;
  return (
    <>
      <nav className="desktop-nav" aria-label="ناوبری اصلی">{navLinks()}
        {roots.length > 0 && <details ref={categoryMenu} className="store-mega" onKeyDown={(event) => {
          if (event.key === "Escape") { categoryMenu.current.open = false; categoryMenu.current.querySelector("summary")?.focus(); }
        }}>
          <summary>منوی دسته‌ها</summary>
          <div className="store-mega-grid">{roots.map((root) => <div key={root.slug}>
            <strong>{renderCategory(root)}</strong>
            {categories.filter(({ parent_slug }) => parent_slug === root.slug).map(renderCategory)}
          </div>)}</div>
        </details>}
      </nav>
      <div className="header-actions">
        <StoreTheme />
        <Link className="icon-button" href="/cart" aria-label="سبد خرید"><Icon name="cart" /></Link>
        <Link className="icon-button" href="/account" aria-label="حساب مشتری"><Icon name="user" /></Link>
        <Link className="icon-button" href="/search" aria-label="جست‌وجوی محصولات"><Icon name="search" /></Link>
        <div className="mobile-nav">
          <button ref={toggle} type="button" className="icon-button mobile-nav-toggle" aria-label="منوی اصلی"
            aria-haspopup="dialog" aria-controls="store-mobile-menu" aria-expanded={open} onClick={() => {
              menu.current?.showModal();
              setOpen(true);
            }}>
            <span className="menu-bars" aria-hidden="true"><i /><i /><i /></span>
          </button>
          <dialog ref={menu} className="mobile-drawer" id="store-mobile-menu" aria-labelledby="store-mobile-menu-title"
            onClose={() => {
              setOpen(false);
              toggle.current?.focus();
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeMenu();
            }}>
            <div className="mobile-drawer-content">
              <div className="mobile-drawer-heading">
                <strong id="store-mobile-menu-title">منوی مستربایک</strong>
                <button className="icon-button" type="button" aria-label="بستن منو" onClick={closeMenu}>×</button>
              </div>
              <nav aria-label="ناوبری موبایل">
                {navLinks()}
                {roots.map(renderCategory)}
                <Link href="/search" onClick={closeMenu}>جست‌وجوی محصولات</Link>
                <Link href="/account" onClick={closeMenu}>حساب کاربری</Link>
                <Link href="/cart" onClick={closeMenu}>سبد خرید</Link>
              </nav>
            </div>
          </dialog>
        </div>
      </div>
      <nav className="mobile-dock" aria-label="دسترسی سریع فروشگاه">
        {[
          ["/", "خانه", "home", pathname === "/"],
          ["/shop", "فروشگاه", "bike", /^\/(shop|product)(?:\/|$)/.test(pathname)],
          ["/search", "جست‌وجو", "search", pathname === "/search"],
          ["/cart", "سبد", "cart", ["/cart", "/checkout"].includes(pathname)],
          ["/account", "حساب", "user", pathname === "/login" || pathname.startsWith("/account")],
        ].map(([href, label, icon, active]) =>
          <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={closeMenu}>
            <Icon name={icon} size={21} /><span>{label}</span>
          </Link>)}
      </nav>
    </>
  );
}
