import AdminForm from "@/components/admin-form";
import { getDatabase } from "@/server/db";
import { requireAdmin } from "@/server/admin/access";

const tehranDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", dateStyle: "medium" });
const calendarDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "UTC", dateStyle: "medium" });

export default async function CouponsPage() {
  await requireAdmin();
  const { rows } = await getDatabase().query(`
    SELECT *, (ends_at AT TIME ZONE 'Asia/Tehran')::date - 1 AS local_end,
      CASE WHEN NOT active THEN 'disabled' WHEN starts_at > now() THEN 'scheduled'
        WHEN ends_at <= now() THEN 'expired' ELSE 'active' END AS validity
    FROM commerce.coupons ORDER BY starts_at DESC, code
  `);
  return <>
    <h1 className="page-title">مدیریت کوپن‌ها</h1>
    <section className="account-panel">
      <h2>ایجاد یا به‌روزرسانی کد</h2>
      <AdminForm entity="coupon" label="ذخیره کوپن">
        <label>کد<input name="code" dir="ltr" maxLength={32} required /></label>
        <label>نوع تخفیف<select name="kind"><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت</option></select></label>
        <label>مقدار (درصد یا ریال)<input name="value" inputMode="numeric" required /></label>
        <label>حداقل جمع کالاها (ریال)<input name="minimum_irr" inputMode="numeric" defaultValue="0" required /></label>
        <label>روز شروع به وقت تهران (شمسی)<input name="starts_at_jalali" dir="ltr" maxLength={10} placeholder="۱۴۰۶/۰۱/۰۱" /></label>
        <label>آخرین روز اعتبار به وقت تهران (شمسی)<input name="ends_at_jalali" dir="ltr" maxLength={10} placeholder="۱۴۰۶/۰۱/۰۱" /></label>
        <label className="admin-check"><input name="active" type="checkbox" defaultChecked /> فعال</label>
      </AdminForm>
    </section>
    <section className="account-panel">
      <h2>کوپن‌های ثبت‌شده</h2>
      {!rows.length && <p>کوپنی ثبت نشده است.</p>}
      <ul className="order-items">{rows.map((row) => <li key={row.code}>
        <bdi>{row.code}</bdi> · {row.value} {row.kind === "percent" ? "درصد" : "ریال"} · {{ active: "فعال", disabled: "غیرفعال", scheduled: "زمان‌بندی‌شده", expired: "منقضی" }[row.validity]}
        {" · از "}{tehranDate.format(row.starts_at)}
        {row.local_end && <> · تا <bdi>{calendarDate.format(row.local_end)}</bdi></>}
      </li>)}</ul>
    </section>
  </>;
}
