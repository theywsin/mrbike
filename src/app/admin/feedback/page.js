import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { moderationQueue } from "@/server/feedback";
import AdminForm from "@/components/admin-form";
import { number } from "@/components/store-format";

export default async function FeedbackAdminPage({ searchParams }) {
  await requireAdmin();
  const query = await searchParams;
  const status = query.status === "published" ? "published" : "pending";
  const parsed = Number(query.page);
  const page = Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 100000 ? parsed : 1;
  const entries = await moderationQueue(status, (page - 1) * 20);
  const href = (value) => `/admin/feedback?status=${status}&page=${value}`;

  return <div className="admin-feedback">
    <h1 className="page-title">دیدگاه‌ها و پرسش‌ها</h1>
    <nav className="admin-feedback-actions" aria-label="وضعیت انتشار">
      <Link className="button account-secondary" href="/admin/feedback" aria-current={status === "pending" ? "page" : undefined}>در انتظار بررسی</Link>
      <Link className="button account-secondary" href="/admin/feedback?status=published" aria-current={status === "published" ? "page" : undefined}>منتشرشده</Link>
    </nav>
    {entries.length === 0 && <p>موردی برای نمایش وجود ندارد.</p>}
    {entries.slice(0, 20).map((entry) => <article className="admin-feedback-entry" key={entry.id}>
      <h2><Link href={`/product/${encodeURIComponent(entry.slug)}`}>{entry.title}</Link></h2>
      <p>{entry.kind === "review" ? `دیدگاه · امتیاز ${number(entry.rating)} از ۵` : "پرسش مشتری"}</p>
      <p dir="auto">{entry.body}</p>
      {entry.answer && <p>پاسخ فروشگاه <bdi>{entry.answer}</bdi></p>}
      <div className="admin-feedback-actions">
        {status === "pending" && <AdminForm entity="feedback" fixed={{ id: entry.id, action: "publish" }} label="انتشار">
          {entry.kind === "question" && <label>پاسخ فروشگاه
            <textarea name="answer" rows={3} minLength={5} maxLength={1000} required />
          </label>}
        </AdminForm>}
        <AdminForm entity="feedback" fixed={{ id: entry.id, action: "reject" }} label={status === "published" ? "لغو انتشار" : "رد"} />
      </div>
    </article>)}
    {(page > 1 || entries.length > 20) && <nav className="admin-feedback-actions" aria-label="صفحه‌های دیدگاه و پرسش">
      {page > 1 && <Link className="button account-secondary" href={href(page - 1)}>صفحهٔ قبل</Link>}
      {entries.length > 20 && <Link className="button account-secondary" href={href(page + 1)}>صفحهٔ بعد</Link>}
    </nav>}
  </div>;
}
