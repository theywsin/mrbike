"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const groups = [
  ["فروشگاه", [
    ["/admin", "◫", "نمای کلی"],
    ["/admin/orders", "▤", "سفارش‌ها"],
    ["/admin/shipments", "▱", "مرسوله‌ها"],
    ["/admin/carts", "▱", "سبدهای خرید"],
    ["/admin/returns", "↩", "مرجوعی و تعویض"],
    ["/admin/operations/payments", "▣", "پرداخت‌ها"],
    ["/admin/operations/customers", "◎", "مشتریان"],
  ]],
  ["کاتالوگ", [
    ["/admin/catalog", "◇", "محصولات"],
    ["/admin/coupons", "%", "کوپن‌ها"],
    ["/admin/blog", "▤", "وبلاگ"],
    ["/admin/feedback", "◇", "دیدگاه‌ها و پرسش‌ها"],
    ["/admin/taxonomy", "⊞", "دسته‌ها و برندها"],
    ["/admin/operations/inventory", "▧", "موجودی"],
  ]],
  ["مدیریت", [["/admin/ride", "⚡", "مدیریت بازی"], ["/admin/campaigns", "▣", "بنر و کمپین"], ["/admin/store-content", "⚙", "محتوای سایت"], ["/admin/settings", "⚙", "تنظیمات سفارش"], ["/admin/sms/leads", "◎", "لیدهای خبرنامه"], ["/admin/sms", "▤", "پیامک‌ها"], ["/admin/operations/activity", "◷", "گزارش فعالیت"]]],
];

export default function AdminNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const current = groups.flatMap(([, entries]) => entries).find(([href]) =>
    pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"))
  )?.[0];
  return <nav className="manager-nav" aria-label="ناوبری مدیریت">
    <select aria-label="بخش مدیریت" value={current} onChange={(event) => router.push(event.target.value)}>
      {groups.map(([group, entries]) => <optgroup key={group} label={group}>
        {entries.map(([href, , label]) => <option key={href} value={href}>{label}</option>)}
      </optgroup>)}
    </select>
    {groups.map(([group, entries]) => <div key={group}>
      <p>{group}</p>
      {entries.map(([href, icon, label]) => {
        const active = current === href;
        return <Link key={href} href={href} aria-current={active ? "page" : undefined}>
          <span aria-hidden="true">{icon}</span>{label}
        </Link>;
      })}
    </div>)}
  </nav>;
}
