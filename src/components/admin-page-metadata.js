import AdminForm from "./admin-form";

export default function AdminPageMetadata({ item, kind }) {
  const seo = item.seo_data ?? {};
  return <details className="admin-details">
    <summary>متادیتا و پیش‌نمایش شبکه‌های اجتماعی</summary>
    <AdminForm entity="page_metadata" fixed={{ id: item.id, kind }}>
      <label>عنوان سئو<input name="title" defaultValue={seo.title || ""} maxLength={120} /></label>
      <label>توضیحات متا<textarea name="description" rows={2} defaultValue={seo.description || ""} maxLength={250} /></label>
      <label>کلیدواژه‌ها (جداشده با ویرگول)<input name="keywords" defaultValue={seo.keywords?.join("، ")} maxLength={300} /></label>
      <label>نشانی Canonical<input name="canonical" dir="ltr" defaultValue={seo.canonical || ""} maxLength={500} /></label>
      <label>عنوان شبکه‌های اجتماعی<input name="socialTitle" defaultValue={seo.socialTitle || ""} maxLength={120} /></label>
      <label>توضیحات شبکه‌های اجتماعی<textarea name="socialDescription" rows={2} defaultValue={seo.socialDescription || ""} maxLength={250} /></label>
      <label>نشانی تصویر Open Graph<input name="image" dir="ltr" defaultValue={seo.image || ""} maxLength={500} /></label>
      <label>متن جایگزین تصویر Open Graph<input name="imageAlt" defaultValue={seo.imageAlt || ""} maxLength={240} /></label>
    </AdminForm>
  </details>;
}
