import Image from "next/image";
import { InitialImageFields } from "@/components/admin-catalog-fields";
import AdminMediaPicker from "@/components/admin-media-picker";
import { mediaLibrary } from "@/server/admin/media-library";
import AdminForm from "@/components/admin-form";
import { requireAdmin } from "@/server/admin/access";
import { getDatabase } from "@/server/db";

function CampaignFields({ campaign = {} }) {
  return <>
    <label>عنوان<input name="title" defaultValue={campaign.title} required maxLength={90} /></label>
    <label>توضیحات<textarea name="description" defaultValue={campaign.description} required maxLength={230} /></label>
    <label>متن دکمه<input name="action_label" defaultValue={campaign.action_label} required maxLength={45} /></label>
    <label>مسیر داخل فروشگاه<input name="href" dir="ltr" defaultValue={campaign.href} placeholder="/shop" required maxLength={500} /></label>
    <label>اولویت نمایش<input name="position" type="number" min={0} max={999} defaultValue={campaign.position ?? 0} required /></label>
    <label>شروع به وقت تهران<input name="starts_at" type="datetime-local" defaultValue={campaign.start_local ?? ""} /></label>
    <label>پایان به وقت تهران<input name="ends_at" type="datetime-local" defaultValue={campaign.end_local ?? ""} /></label>
    <label className="admin-check"><input name="active" type="checkbox" defaultChecked={campaign.active} /> فعال</label>
  </>;
}

export default async function CampaignsPage() {
  await requireAdmin();
  const [{ rows }, library] = await Promise.all([getDatabase().query(`
    SELECT *, to_char(starts_at AT TIME ZONE 'Asia/Tehran', 'YYYY-MM-DD"T"HH24:MI') AS start_local,
      to_char(ends_at AT TIME ZONE 'Asia/Tehran', 'YYYY-MM-DD"T"HH24:MI') AS end_local,
      CASE WHEN NOT active THEN 'پیش‌نویس'
        WHEN ends_at <= now() THEN 'پایان‌یافته'
        WHEN starts_at > now() THEN 'زمان‌بندی‌شده' ELSE 'در حال نمایش' END AS status
    FROM commerce.home_campaigns ORDER BY position, id
  `), mediaLibrary()]);
  return <>
    <h1 className="page-title">بنرها و کمپین‌های صفحهٔ اصلی</h1>
    <section className="account-panel">
      <h2>بنر جدید</h2>
      <p>تا شش بنر فعال به ترتیب اولویت نمایش داده می‌شوند. تاریخ‌ها اختیاری‌اند.</p>
      <AdminForm entity="campaign" label="ایجاد بنر"><CampaignFields /><InitialImageFields alt={false} /></AdminForm>
    </section>
    <section className="account-panel">
      <h2>بنرهای ثبت‌شده</h2>
      {!rows.length && <p>هنوز بنری ثبت نشده است.</p>}
      {rows.map((campaign) => <details className="admin-details" key={campaign.id}>
        <summary>{campaign.title} · {campaign.status}</summary>
        {campaign.image_key && <Image src={`/api/media/${campaign.image_key}`} alt={campaign.title} width={480} height={180} style={{ maxWidth: "100%", height: "auto" }} />}
        <AdminForm entity="campaign" fixed={{ id: campaign.id }}><CampaignFields campaign={campaign} /></AdminForm>
        <AdminForm media fixed={{ campaign: campaign.id, action: "upload" }} label={campaign.image_key ? "جایگزینی تصویر بنر" : "بارگذاری تصویر بنر"}>
          <label>تصویر بنر<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
        </AdminForm>
        <AdminMediaPicker keys={library} target={{ campaign: campaign.id }} />
        {campaign.image_key && <AdminForm media fixed={{ campaign: campaign.id, action: "remove" }} label="حذف تصویر بنر" />}
        <AdminForm entity="campaign" fixed={{ id: campaign.id, action: "delete" }} confirmMessage="این بنر حذف شود؟" label="حذف بنر" />
      </details>)}
    </section>
  </>;
}
