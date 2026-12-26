import AdminForm from "@/components/admin-form";
import { getDatabase } from "@/server/db";
import { requireAdmin } from "@/server/admin/access";

export default async function CouponsPage() {
  await requireAdmin();
  const { rows } = await getDatabase().query(`
    SELECT *, (ends_at AT TIME ZONE 'Asia/Tehran')::date - 1 AS local_end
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
        <label>آخرین روز اعتبار به وقت تهران<input name="ends_at" type="date" /></label>
        <label className="admin-check"><input name="active" type="checkbox" defaultChecked /> فعال</label>
      </AdminForm>
    </section>
    <section className="account-panel">
      <h2>کوپن‌های ثبت‌شده</h2>
      {!rows.length && <p>کوپنی ثبت نشده است.</p>}
      <ul className="order-items">{rows.map((row) => <li key={row.code}>
        <bdi>{row.code}</bdi> · {row.value} {row.kind === "percent" ? "درصد" : "ریال"} · {row.active ? "فعال" : "غیرفعال"}
        {row.local_end && <> · تا <bdi>{new Intl.DateTimeFormat("fa-IR", { timeZone: "UTC" }).format(row.local_end)}</bdi></>}
      </li>)}</ul>
    </section>
  </>;
}
