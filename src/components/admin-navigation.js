"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  ["فروشگاه", [
    ["/admin", "◫", "نمای کلی"],
    ["/admin/orders", "▤", "سفارش‌ها"],
    ["/admin/operations/payments", "▣", "پرداخت‌ها"],
    ["/admin/operations/customers", "◎", "مشتریان"],
  ]],
  ["کاتالوگ", [
    ["/admin/catalog", "◇", "محصولات"],
    ["/admin/taxonomy", "⊞", "دسته‌ها و برندها"],
    ["/admin/operations/inventory", "▧", "موجودی"],
  ]],
  ["مدیریت", [["/admin/operations/activity", "◷", "گزارش فعالیت"]]],
];

export default function AdminNavigation() {
  const pathname = usePathname();
  return <nav className="manager-nav" aria-label="ناوبری مدیریت">
    {groups.map(([group, entries]) => <div key={group}>
      <p>{group}</p>
      {entries.map(([href, icon, label]) => {
        const active = pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"));
        return <Link key={href} href={href} aria-current={active ? "page" : undefined}>
          <span aria-hidden="true">{icon}</span>{label}
        </Link>;
      })}
    </div>)}
  </nav>;
}
