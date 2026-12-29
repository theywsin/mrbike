import { randomUUID } from "node:crypto";
import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";
import { smsId, smsKinds } from "@/server/commerce/sms-outbox.mjs";
import { orderDate } from "@/components/order-format";

const statuses = { queued: "در صف", sending: "در حال ارسال", accepted: "پذیرفته‌شده توسط سرویس", review: "نیازمند بررسی", cancelled: "لغوشده" };

export default async function SmsAdmin({ searchParams }) {
  await requireAdmin();
  const values = await searchParams;
  const page = Math.min(10000, Math.max(1, Number.parseInt(values.page, 10) || 1));
  const status = Object.hasOwn(statuses, values.status) ? values.status : "";
  const db = getDatabase();
  const [{ rows: [settings] }, { rows }] = await Promise.all([
    db.query("SELECT templates,token_cipher IS NOT NULL AS has_token FROM commerce.sms_settings WHERE id=$1", [smsId]),
    db.query(`SELECT id,kind,status,provider_ref,delivery_status,created_at,right(phone,4) AS suffix FROM commerce.sms_outbox
      WHERE ($1='' OR status=$1) ORDER BY created_at DESC,id LIMIT 26 OFFSET $2`, [status, (page - 1) * 25]),
  ]);
  const link = (next) => "?" + new URLSearchParams({ status, page: String(next) });
  return <>
    <h1 className="page-title">مدیریت پیامک‌ها</h1>
    <Link className="button" href="/admin/sms/leads">لیدهای خبرنامهٔ پیامکی</Link>
    <div className="admin-grid">
      <section className="account-panel">
        <h2>الگوها و اتصال</h2>
        <p>{settings.has_token || process.env.MELIPAYAMAK_API_TOKEN ? "توکن ارسال ثبت شده است." : "توکن ارسال ثبت نشده است."}</p>
        <AdminForm entity="sms_settings" fixed={{ id: smsId }}>
          <label>جایگزینی توکن کنسول ملی‌پیامک<input name="token" type="password" autoComplete="new-password" maxLength={500} /></label>
          {Object.entries(smsKinds).map(([kind,label]) => <fieldset className="account-form" key={kind}>
            <legend>{label}</legend>
            {kind !== "marketing" && <label>سرویس الگو<select name={kind + "_provider"} defaultValue={settings.templates[kind]?.provider ?? "melipayamak"}>
              <option value="melipayamak">ملی‌پیامک</option><option value="limo">لیمو اس‌ام‌اس</option>
            </select></label>}
            <label>شناسه الگوی تأییدشده<input name={kind + "_pattern"} inputMode="numeric" defaultValue={settings.templates[kind]?.pattern ?? ""} /></label>
            <label className="admin-check"><input name={kind + "_enabled"} type="checkbox" defaultChecked={settings.templates[kind]?.enabled} /> فعال</label>
          </fieldset>)}
        </AdminForm>
      </section>
      <section className="account-panel"><h2>پیام تبلیغاتی</h2>
        <AdminForm entity="sms_marketing" fixed={{ id: randomUUID() }} confirmMessage="پیام برای گروه انتخابی در صف قرار بگیرد؟" label="افزودن به صف">
          <label>گیرندگان<select name="audience"><option value="customers">مشتریان دارای رضایت</option><option value="newsletter">اعضای تأییدشدهٔ خبرنامه</option></select></label>
          <label>آرگومان متن در الگوی تأییدشده<textarea name="message" rows={3} maxLength={250} required /></label>
        </AdminForm>
      </section>
    </div>
    <section className="account-panel">
      <h2>صف و گزارش</h2>
      <form className="account-form admin-filters" action="/admin/sms"><label>وضعیت<select name="status" defaultValue={status}>
        <option value="">همه</option>{Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select></label><button className="button account-secondary">فیلتر</button></form>
      {rows.length ? <ul className="admin-records">{rows.slice(0,25).map((job) => <li key={job.id}>
        <div><strong>{smsKinds[job.kind]}</strong>
          <p>{statuses[job.status]} · پایان شماره <bdi>{job.suffix}</bdi> · {orderDate(job.created_at)}</p>
          {job.provider_ref && <p>شناسهٔ سرویس <bdi>{job.provider_ref}</bdi></p>}
        </div>
        {job.status === "accepted" && job.provider_ref && <AdminForm entity="sms_delivery" fixed={{ id: job.id }} label="ثبت نتیجهٔ استعلام">
          <label>نتیجهٔ گزارش کنسول<select name="delivery" defaultValue={job.delivery_status ?? ""} required>
            <option value="" disabled>در انتظار استعلام</option><option value="delivered">تحویل شده</option><option value="undelivered">تحویل نشده</option>
          </select></label>
        </AdminForm>}
        {job.status === "queued" && <AdminForm entity="sms_dispatch" fixed={{ id: job.id }} confirmMessage="این پیامک به سرویس ارسال شود؟" label="ارسال" />}
      </li>)}</ul> : <p className="empty-message">پیامکی در این فهرست نیست.</p>}
      {(page > 1 || rows.length > 25) && <nav className="pagination">
        {page>1 && <Link href={link(page-1)}>قبلی</Link>}{rows.length>25 && <Link href={link(page+1)}>بعدی</Link>}
      </nav>}
    </section>
  </>;
}
