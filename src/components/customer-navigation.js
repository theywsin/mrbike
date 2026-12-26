"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./store-icon";

const pages = [
  ["/account", "home", "داشبورد"],
  ["/account/orders", "cart", "سفارش‌های من"],
  ["/account/addresses", "pin", "نشانی‌های من"],
  ["/account/profile", "user", "پروفایل کاربری"],
  ["/account/sessions", "clock", "نشست‌های فعال"],
  ["/guide", "headset", "راهنمای خرید"],
];

export default function CustomerNavigation({ admin }) {
  const path = usePathname();
  return <nav aria-label="حساب مشتری">
    {pages.map(([href, icon, label]) => {
      const current = path === href || (href !== "/account" && path.startsWith(href + "/"));
      return <Link key={href} href={href} aria-current={current ? "page" : undefined}>
        <Icon name={icon} />{label}
      </Link>;
    })}
    {admin && <Link href="/admin"><Icon name="layers" />پنل مدیریت</Link>}
  </nav>;
}
