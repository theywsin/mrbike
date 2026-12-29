import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { asciiDigits, localPhone, normalizePhone } from "@/components/phone";
import { orderDate } from "@/components/order-format";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";

const states = { pending: "در انتظار پیگیری", confirmed: "تأییدشده", unsubscribed: "لغو عضویت" };

export default async function Leads({ searchParams }) {
  await requireAdmin();
  const values = await searchParams;
  const status = Object.hasOwn(states, values.status) ? String(values.status) : "";
  const q = asciiDigits(values.q).slice(0, 32);
  const number = normalizePhone(q) || q.replace(/\D/g, "").replace(/^0/, "");
  const page = Math.min(10000, Math.max(1, parseInt(values.page, 10) || 1));
  const { rows } = await getDatabase().query(`
    SELECT l.*,count(*) OVER() AS total, r.id IS NOT NULL AS eligible
    FROM commerce.sms_leads l LEFT JOIN commerce.newsletter_recipients r ON r.id=l.id
    WHERE ($1='' OR l.status=$1) AND strpos(l.phone,$2)>0
    ORDER BY l.created_at DESC,l.id LIMIT 26 OFFSET $3
  `, [status, number, (page - 1) * 25]);
  const link = (n) => "?" + new URLSearchParams({ q, status, page: String(n) });
  return <>
    <h1 className="page-title">لیدهای خبرنامهٔ پیامکی</h1>
    <section className="account-panel">
      <p>شماره‌های ثبت‌شده در صفحهٔ اصلی را پس از بررسی رضایت صاحب شماره تأیید کنید.</p>
      <Link className="button" href="/admin/sms">ارسال از بخش پیام تبلیغاتی</Link>
      <form className="account-form">
        <label>جست‌وجوی شماره<input type="tel" dir="ltr" name="q" maxLength={32} defaultValue={q} /></label>
        <label>وضعیت<select name="status" defaultValue={status}>
          <option value="">همه</option>
          {Object.entries(states).map(([key,title]) => <option value={key} key={key}>{title}</option>)}
        </select></label>
        <button className="button button-primary">جست‌وجو</button>
      </form>
      <p>{rows.length ? Number(rows[0].total).toLocaleString("fa-IR") + " شماره" : "شماره‌ای پیدا نشد."}</p>
    </section>
    <div className="admin-grid">
      {rows.slice(0,25).map(({ id, phone, status, created_at, eligible }) =>
        <section className="account-panel" key={id}>
          <h2><a href={"tel:" + phone} dir="ltr">{localPhone(phone)}</a></h2>
          <p>{states[status]} · {orderDate(created_at)}</p>
          {status === "confirmed" && !eligible && <p>ارسال تبلیغاتی در حساب مشتری غیرفعال است.</p>}
          {status === "pending" && <AdminForm entity="sms_lead" fixed={{ id, status: "confirmed" }}
            label="تأیید عضویت" confirmMessage="رضایت صاحب شماره برای دریافت پیامک بررسی شده است؟" />}
          {status !== "unsubscribed" && <AdminForm entity="sms_lead" fixed={{ id, status: "unsubscribed" }}
            label="لغو عضویت" confirmMessage="عضویت این شماره در خبرنامه لغو شود؟" />}
        </section>)}
    </div>
    {page > 1 && <Link className="button" href={link(page-1)}>قبلی</Link>}
    {rows.length > 25 && <Link className="button" href={link(page+1)}>بعدی</Link>}
  </>;
}
