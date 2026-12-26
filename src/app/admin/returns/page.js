import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { orderDate } from "@/components/order-format";
import { returnKinds, returnStatuses } from "@/components/return-format";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";

export default async function ReturnsPage({ searchParams }) {
  await requireAdmin();
  const values = await searchParams;
  const status = Object.hasOwn(returnStatuses, values.status) ? values.status : "pending";
  const page = Math.max(1, Math.min(10000, Number.parseInt(values.page, 10) || 1));
  const { rows } = await getDatabase().query(`
    SELECT id, order_id, kind, reason, response, created_at FROM commerce.return_requests
    WHERE status=$1 ORDER BY created_at DESC, id LIMIT 21 OFFSET $2
  `, [status, (page - 1) * 20]);
  return <>
    <h1 className="page-title">درخواست‌های مرجوعی و تعویض</h1>
    <nav className="admin-nav" aria-label="وضعیت درخواست">
      {Object.entries(returnStatuses).map(([key, label]) =>
        <Link key={key} href={`?status=${key}`} aria-current={status === key ? "page" : undefined}>{label}</Link>)}
    </nav>
    {!rows.length && <p className="empty-message">درخواستی در این وضعیت وجود ندارد.</p>}
    {rows.slice(0, 20).map((entry) => <section key={entry.id} className="account-panel">
      <h2>{returnKinds[entry.kind]} · {orderDate(entry.created_at)}</h2>
      <Link className="account-text-button" href={`/admin/orders/${entry.order_id}`}>مشاهدهٔ سفارش <bdi>{entry.order_id.slice(0, 8)}</bdi></Link>
      <p dir="auto">{entry.reason}</p>
      {entry.response && <p dir="auto">پاسخ فروشگاه: {entry.response}</p>}
      {["pending", "approved"].includes(status) &&
        <AdminForm entity="return_request" fixed={{ id: entry.id }} label="ثبت نتیجه">
          <label>نتیجه<select name="status">
            {status === "pending" ? <><option value="approved">تأیید درخواست</option><option value="rejected">رد درخواست</option></> :
              <option value="completed">ثبت انجام درخواست</option>}
          </select></label>
          <label>پاسخ به مشتری<textarea name="response" minLength={5} maxLength={1000} rows={2} required /></label>
        </AdminForm>}
    </section>)}
    {(page > 1 || rows.length > 20) && <nav className="pagination" aria-label="صفحه‌بندی درخواست‌ها">
      {page > 1 && <Link href={`?status=${status}&page=${page - 1}`}>قبلی</Link>}
      {rows.length > 20 && page < 10000 && <Link href={`?status=${status}&page=${page + 1}`}>بعدی</Link>}
    </nav>}
  </>;
}
