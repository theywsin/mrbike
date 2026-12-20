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
  ["/guide", "راهنمای خرید"],
];

export default function StoreNavigation() {
  const pathname = usePathname();
  const menu = useRef(null);
  const toggle = useRef(null);
  const [open, setOpen] = useState(false);
  const closeMenu = () => menu.current?.close();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    function closeOnDesktop(event) {
      if (event.matches) menu.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const navLinks = () => links.map(([href, label]) => {
    const active = pathname === href || (href === "/shop" && /^\/(shop|product)\//.test(pathname));
    return <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={closeMenu}>{label}</Link>;
  });
  return (
    <>
      <nav className="desktop-nav" aria-label="ناوبری اصلی">{navLinks()}</nav>
      <div className="header-actions">
        <StoreTheme />
        <Link className="icon-button" href="/cart" aria-label="سبد خرید"><Icon name="cart" /></Link>
        <Link className="icon-button" href="/account" aria-label="حساب مشتری"><Icon name="user" /></Link>
        <Link className="icon-button" href="/shop#catalog-filters" aria-label="جست‌وجوی محصولات"><Icon name="search" /></Link>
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
          ["/shop#catalog-filters", "جست‌وجو", "search", false],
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
