import { requireAdmin } from "@/server/admin/access";
import { taxonomy } from "@/server/admin/catalog";
import AdminForm from "@/components/admin-form";

function Fields({ item }) {
  return <>
    <label>نام<input name="name" defaultValue={item?.name} maxLength={120} required /></label>
    <label>شناسه نشانی<input name="slug" dir="ltr" defaultValue={item?.slug} maxLength={120} required /></label>
  </>;
}

export default async function TaxonomyPage() {
  await requireAdmin();
  const { categories, brands } = await taxonomy();
  return <>
    <h1 className="page-title">دسته‌بندی‌ها و برندها</h1>
    <div className="admin-grid">
      {[["category", "دسته‌بندی", categories], ["brand", "برند", brands]].map(([kind, label, rows]) =>
        <section key={kind} className="account-panel">
          <h2>{label}</h2>
          {rows.map((item) => <details className="admin-details" key={item.id}>
            <summary>{item.name}</summary>
            <AdminForm entity="taxonomy" fixed={{ kind, id: item.id }}><Fields item={item} /></AdminForm>
          </details>)}
          <AdminForm entity="taxonomy" fixed={{ kind }} label={`افزودن ${label}`}><Fields /></AdminForm>
        </section>)}
    </div>
  </>;
}
