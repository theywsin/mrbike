import AdminImages from "@/components/admin-images";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/access";
import { productList, taxonomy } from "@/server/admin/catalog";
import AdminForm from "@/components/admin-form";
import { NewProductVariants, ProductFields } from "@/components/admin-catalog-fields";

export default async function CatalogPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.replaceAll("\0", "").trim().slice(0, 100) : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page, 10) || 1));
  const [list, choices] = await Promise.all([productList(q, page), taxonomy()]);
  const url = (next) => `/admin/catalog?${new URLSearchParams({ q, page: String(next) })}`;
  return <>
    <div className="manager-heading">
      <h1 className="page-title">مدیریت محصولات</h1>
      <a className="button account-secondary" href={choices.categories.length ? "#new-product" : "/admin/taxonomy"}>
        {choices.categories.length ? "افزودن محصول" : "ساخت دسته‌بندی"}
      </a>
    </div>
    <div className="admin-grid">
      <section className="account-panel">
        <form className="account-form" action="/admin/catalog">
          <label>جست‌وجوی عنوان یا کد کالا<input name="q" defaultValue={q} maxLength={100} /></label>
          <button className="button account-secondary">جست‌وجو</button>
        </form>
        {list.rows.length > 0 && <AdminForm entity="product_bulk" label="اعمال روی محصولات انتخاب‌شده">
          <ul className="admin-records">{list.rows.map((product) => <li key={product.id}>
            <label className="admin-check"><input type="checkbox" name="ids" value={product.id} />
              <span><strong>{product.title}</strong> · {product.category} · {product.active ? "منتشرشده" : "پیش‌نویس"}</span>
            </label>
            <Link className="button account-secondary" href={`/admin/catalog/${product.id}`}>ویرایش</Link>
          </li>)}</ul>
          <label>عملیات گروهی<select name="operation" defaultValue="" required>
            <option value="" disabled>انتخاب عملیات</option><option value="publish">انتشار</option><option value="draft">تبدیل به پیش‌نویس</option>
          </select></label>
        </AdminForm>}
        {!list.rows.length && <p className="empty-message">محصولی یافت نشد.</p>}
        {(page > 1 || list.more) && <nav className="pagination" aria-label="صفحات محصولات">
          {page > 1 && <Link href={url(page - 1)}>قبلی</Link>}{list.more && <Link href={url(page + 1)}>بعدی</Link>}
        </nav>}
      </section>
      <section className="account-panel" id="new-product" tabIndex={-1}>
        <h2>محصول جدید</h2>
        {choices.categories.length ? <AdminForm entity="product" label="ایجاد محصول" destination="/admin/catalog/">
          <ProductFields choices={choices} />
          <AdminImages gallery label="گالری محصول" />
          <NewProductVariants />
        </AdminForm> : <Link className="account-text-button" href="/admin/taxonomy">ابتدا یک دسته‌بندی بسازید</Link>}
      </section>
    </div>
  </>;
}
