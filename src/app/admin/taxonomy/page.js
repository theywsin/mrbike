import AdminImages from "@/components/admin-images";
import Image from "next/image";
import { requireAdmin } from "@/server/admin/access";
import { taxonomy } from "@/server/admin/catalog";
import AdminForm from "@/components/admin-form";
import AdminPageMetadata from "@/components/admin-page-metadata";

function Fields({ item, categories }) {
  const seoHelp = `category-seo-help-${item?.id ?? "new"}`;
  return <>
    <label>نام<input name="name" defaultValue={item?.name} maxLength={120} required /></label>
    <label>شناسه نشانی<input name="slug" dir="ltr" defaultValue={item?.slug} maxLength={120} required /></label>
    {!categories && <>
      <label>توضیحات برند<textarea name="description" maxLength={1200} rows={3} defaultValue={item?.description} /></label>
      <label>ترتیب نمایش<input name="position" type="number" min={0} max={99999} defaultValue={item?.position ?? 0} required /></label>
      <label>عنوان سئو<input name="seo_title" maxLength={70} defaultValue={item?.seo_title} /></label>
      <label>توضیحات سئو<textarea name="seo_description" maxLength={180} defaultValue={item?.seo_description} /></label>
    </>}
    {categories && <>
      <label>دستهٔ والد<select name="parent_id" defaultValue={item?.parent_id ?? ""}>
        <option value="">دستهٔ اصلی</option>
        {categories.filter(({ id }) => id !== item?.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>ترتیب نمایش<input name="position" type="number" min={0} max={99999} defaultValue={item?.position ?? 0} required /></label>
      <label>ویژگی‌های قابل فیلتر
        <textarea name="filter_keys" rows={2} maxLength={520} defaultValue={item?.filter_keys?.join("، ")} aria-describedby={item ? `facet-help-${item.id}` : "facet-help-new"} />
        <small id={item ? `facet-help-${item.id}` : "facet-help-new"}>نام دقیق ویژگیِ تنوع را با ویرگول جدا کنید، مثل قطر چرخ، جنس فریم.</small>
      </label>
      <label>توضیحات<textarea name="description" rows={3} maxLength={1200} defaultValue={item?.description} /></label>
      <fieldset className="account-form">
        <legend>تنظیمات سئو</legend>
        <p id={seoHelp}>اختیاری. اگر خالی بمانند، نام و توضیح دسته استفاده می‌شوند.</p>
        <label>عنوان سئو (تا ۷۰ کاراکتر)
          <input name="seo_title" dir="auto" maxLength={70} defaultValue={item?.seo_title} aria-describedby={seoHelp} />
        </label>
        <label>توضیح سئو (تا ۱۸۰ کاراکتر)
          <textarea name="seo_description" dir="auto" rows={3} maxLength={180} defaultValue={item?.seo_description} aria-describedby={seoHelp} />
        </label>
      </fieldset>
    </>}
  </>;
}

export default async function TaxonomyPage() {
  await requireAdmin();
  const { categories, brands } = await taxonomy();
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  return <>
    <h1 className="page-title">دسته‌بندی‌ها و برندها</h1>
    <div className="admin-grid">
      {[["category", "دسته‌بندی", categories], ["brand", "برند", brands]].map(([kind, label, rows]) =>
        <section key={kind} className="account-panel">
          <h2>{label}</h2>
          {rows.map((item) => <details className="admin-details" key={item.id}>
            <summary>{item.image_key && <Image src={"/api/media/" + item.image_key} alt="" width={56} height={42} unoptimized style={{display:"inline-block",objectFit:"contain",marginInlineEnd:10}} />}{item.name}{item.parent_id && <> · والد: {names.get(item.parent_id)}</>}</summary>
            <AdminForm entity="taxonomy" fixed={{ kind, id: item.id }}>
              <Fields item={item} categories={kind === "category" ? categories : undefined} />
            </AdminForm>
            <AdminPageMetadata item={item} kind={kind} />
            {kind === "brand" && <>
              {item.image_key && <Image src={"/api/media/" + item.image_key} alt={item.image_alt || item.name} width={120} height={90} />}
              <AdminForm media fixed={{ brand: item.id, action: "upload" }} label="بارگذاری لوگو">
                <label>لوگو<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
                <label>متن جایگزین<input name="alt" maxLength={240} defaultValue={item.image_alt} /></label>
              </AdminForm>
              {item.image_key && <AdminForm media fixed={{ brand: item.id, action: "remove" }} label="برداشتن لوگو" />}
              <AdminForm entity="taxonomy" fixed={{ kind, id: item.id, action: "delete" }}
                confirmMessage="برند حذف و ارتباط محصولات با آن برداشته شود؟" label="حذف برند" />
            </>}
            {kind === "category" && <>
              {item.image_key && <Image src={`/api/media/${item.image_key}`} alt={item.image_alt || item.name} width={120} height={90} unoptimized />}
              <AdminForm media fixed={{ category: item.id, action: "upload" }} label="ثبت تصویر دسته">
                <label>تصویر دسته<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
                <label>متن جایگزین تصویر<input name="alt" maxLength={240} defaultValue={item.image_alt} /></label>
              </AdminForm>
              {item.image_key && <AdminForm media fixed={{ category: item.id, action: "remove" }} label="برداشتن تصویر دسته" />}
            </>}
          </details>)}
          <AdminForm entity="taxonomy" fixed={{ kind }} label={`افزودن ${label}`}>
            <AdminImages label={kind === "brand" ? "لوگوی برند" : "تصویر دسته‌بندی"} />
            <Fields categories={kind === "category" ? categories : undefined} />
          </AdminForm>
        </section>)}
    </div>
  </>;
}
