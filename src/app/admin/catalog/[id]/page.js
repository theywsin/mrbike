import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminProduct, taxonomy } from "@/server/admin/catalog";
import { isUuid } from "@/server/customer";
import AdminForm from "@/components/admin-form";
import { ProductFields, VariantFields } from "@/components/admin-catalog-fields";

export default async function ProductAdmin({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [product, choices] = await Promise.all([adminProduct(id), taxonomy()]);
  if (!product) notFound();
  const used = new Set(product.media.map((item) => item.position));
  const nextPosition = Array.from({ length: 100 }, (_, index) => index).find((index) => !used.has(index));
  return <>
    <Link href="/admin/catalog" className="account-text-button">بازگشت به محصولات</Link>
    <h1 className="page-title">{product.title}</h1>
    <div className="admin-grid">
      <section className="account-panel"><h2>مشخصات محصول</h2>
        <AdminForm entity="product" fixed={{ id }} key={JSON.stringify(product)} label="ذخیره محصول"><ProductFields product={product} choices={choices} /></AdminForm>
      </section>
      <section className="account-panel">
        <h2>پیشنهادهای منتخب صفحهٔ اصلی</h2>
        <AdminForm entity="featured_product" fixed={{ id }} key={product.home_position ?? "none"} label="ذخیرهٔ جایگاه">
          <label>جایگاه نمایش<input name="position" type="number" min={0} max={999} defaultValue={product.home_position ?? ""} /></label>
          <p>عدد کوچک‌تر زودتر نمایش داده می‌شود. برای برداشتن محصول از پیشنهادها، مقدار را خالی بگذارید.</p>
        </AdminForm>
      </section>
      <section className="account-panel">
        <h2>تصاویر محصول</h2>
        <ul className="admin-records">{product.media.map((image) => <li key={image.position}>
          <Image src={`/api/media/${image.storage_key}`} alt={image.alt_text} width={84} height={64} unoptimized />
          <span>جایگاه {image.position + 1}</span>
          <AdminForm media fixed={{ action: "remove", product: id, position: image.position }} label="حذف تصویر" />
        </li>)}</ul>
        {nextPosition !== undefined && <AdminForm media fixed={{ action: "upload", product: id, position: nextPosition }} label="افزودن تصویر">
          <label>فایل PNG، JPEG یا WebP تا ۵ مگابایت<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
          <label>متن جایگزین<input name="alt" maxLength={240} /></label>
        </AdminForm>}
      </section>
    </div>
    <h2 className="admin-heading">گونه‌ها، قیمت و موجودی</h2>
    <div className="admin-variants">
      {product.variants.map((variant) => <section className="account-panel" key={variant.id}>
        <h3><bdi>{variant.sku}</bdi></h3>
        <AdminForm entity="variant" fixed={{ product_id: id, id: variant.id }} label="ذخیره گونه">
          <VariantFields variant={variant} />
        </AdminForm>
      </section>)}
      <section className="account-panel"><h3>گونه جدید</h3>
        <AdminForm entity="variant" fixed={{ product_id: id }} label="افزودن گونه"><VariantFields /></AdminForm>
      </section>
    </div>
  </>;
}
