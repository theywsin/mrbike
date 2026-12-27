import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminProduct, taxonomy } from "@/server/admin/catalog";
import { isUuid } from "@/server/customer";
import AdminForm from "@/components/admin-form";
import AdminPageMetadata from "@/components/admin-page-metadata";
import AdminMediaPicker from "@/components/admin-media-picker";
import { mediaLibrary } from "@/server/admin/media-library";
import { ProductFields, VariantFields } from "@/components/admin-catalog-fields";

export default async function ProductAdmin({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [product, choices, library] = await Promise.all([adminProduct(id), taxonomy(), mediaLibrary()]);
  if (!product) notFound();
  const canAddImage = product.media.length < 100;
  return <>
    <Link href="/admin/catalog" className="account-text-button">بازگشت به محصولات</Link>
    <h1 className="page-title">{product.title}</h1>
    <nav className="account-actions" aria-label="بخش‌های ویرایش محصول">
      <a href="#product-general">اطلاعات عمومی</a><a href="#product-media">تصاویر</a><a href="#product-variants">تنوع، قیمت و موجودی</a>
    </nav>
    <div className="admin-grid">
      <section className="account-panel" id="product-general"><h2>مشخصات محصول</h2>
        <AdminForm entity="product" fixed={{ id }} key={JSON.stringify(product)} label="ذخیره محصول"><ProductFields product={product} choices={choices} /></AdminForm>
        <AdminPageMetadata item={product} kind="product" />
      </section>
      <section className="account-panel">
        <h2>پیشنهادهای منتخب صفحهٔ اصلی</h2>
        <AdminForm entity="featured_product" fixed={{ id }} key={product.home_position ?? "none"} label="ذخیرهٔ جایگاه">
          <label>جایگاه نمایش<input name="position" type="number" min={0} max={999} defaultValue={product.home_position ?? ""} /></label>
          <p>عدد کوچک‌تر زودتر نمایش داده می‌شود. برای برداشتن محصول از پیشنهادها، مقدار را خالی بگذارید.</p>
        </AdminForm>
      </section>
      <section className="account-panel" id="product-media">
        <h2>تصاویر محصول</h2>
        <ul className="admin-records">{product.media.map((image) => <li key={image.position}>
          <Image src={`/api/media/${image.storage_key}`} alt={image.alt_text} width={84} height={64} unoptimized />
          <span>جایگاه {image.position + 1}{image.position === product.media[0]?.position && " · تصویر اصلی"}</span>
          {image.position !== 0 && <AdminForm media fixed={{ action: "move", product: id, position: image.position, destination: 0 }} label="تصویر اصلی" />}
          <details><summary>جایگزینی یا تغییر جایگاه</summary>
            <AdminForm media fixed={{ action: "move", product: id, position: image.position }} label="تغییر جایگاه">
              <label>جایگاه جدید (۰ تا ۹۹)<input type="number" name="destination" min={0} max={99} defaultValue={image.position} required /></label>
            </AdminForm>
            <AdminForm media fixed={{ action: "upload", product: id, position: image.position }} label="جایگزینی تصویر">
              <label>تصویر<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
              <label>متن جایگزین<input name="alt" maxLength={240} defaultValue={image.alt_text} /></label>
            </AdminForm>
            <AdminMediaPicker keys={library} target={{ product: id, position: image.position }} />
          </details>
          <AdminForm media fixed={{ action: "remove", product: id, position: image.position }} label="حذف تصویر" />
        </li>)}</ul>
        {canAddImage && <AdminForm media fixed={{ action: "upload", product: id, position: "append" }} label="افزودن تصویر">
          <label>فایل PNG، JPEG یا WebP تا ۱۰ مگابایت<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
          <label>متن جایگزین<input name="alt" maxLength={240} /></label>
        </AdminForm>}
        {canAddImage && <AdminMediaPicker keys={library} target={{ product: id, position: "append" }} />}
      </section>
    </div>
    <h2 className="admin-heading" id="product-variants">تنوع‌ها، قیمت و موجودی</h2>
    <details className="account-panel admin-details">
      <summary>ساخت ترکیب‌های تنوع</summary>
      <AdminForm entity="variant_generate" fixed={{ product_id: id }} label="ساخت ترکیب‌ها">
        <p>در هر خط نام یک ویژگی و گزینه‌هایش را وارد کنید. ترکیب‌های تازه با موجودی صفر و غیرفعال ساخته می‌شوند.</p>
        <label>ویژگی‌ها<textarea name="axes" placeholder={"رنگ: آبی، مشکی\nسایز: متوسط، بزرگ"} rows={4} maxLength={2000} required /></label>
        <label>پیشوند کد کالا<input name="sku_prefix" dir="ltr" maxLength={65} required /></label>
        <label>قیمت اولیه (ریال)<input name="price_irr" inputMode="numeric" required /></label>
      </AdminForm>
    </details>
    {product.variants.length > 1 && <details className="account-panel admin-details">
      <summary>ویرایش گروهی قیمت و موجودی</summary>
      <AdminForm entity="variant_bulk" fixed={{ product_id: id }} label="اعمال روی تنوع‌های انتخاب‌شده">
        <p>حداکثر ۲۵ تنوع انتخاب کنید. فیلد خالی از تغییر آن مقدار صرف‌نظر می‌کند.</p>
        {product.variants.map((variant) => <label className="admin-check" key={variant.id}>
          <input type="checkbox" name="ids" value={variant.id} /> <bdi>{variant.sku}</bdi> · {Object.values(variant.attributes).join(" / ")}
        </label>)}
        <label>قیمت فروش جدید (ریال)<input name="price_irr" inputMode="numeric" /></label>
        <label>موجودی کل جدید<input name="on_hand" inputMode="numeric" /></label>
      </AdminForm>
    </details>}
    <div className="admin-variants">
      {product.variants.map((variant) => <section className="account-panel" key={variant.id}>
        <h3><bdi>{variant.sku}</bdi></h3>
        <AdminForm entity="variant" fixed={{ product_id: id, id: variant.id }} label="ذخیره گونه">
          <VariantFields variant={variant} />
        </AdminForm>
        <h4>تصویر این تنوع</h4>
        {variant.image_key && <Image src={"/api/media/" + variant.image_key} alt={variant.image_alt} width={150} height={100} />}
        <AdminForm media fixed={{ action: "upload", variant: variant.id }} label="بارگذاری تصویر تنوع">
          <label>تصویر<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
          <label>متن جایگزین<input name="alt" maxLength={240} defaultValue={variant.image_alt} /></label>
        </AdminForm>
        <AdminMediaPicker keys={library} target={{ variant: variant.id }} />
        {variant.image_key && <AdminForm media fixed={{ action: "remove", variant: variant.id }} label="برداشتن تصویر تنوع" />}
      </section>)}
      <section className="account-panel"><h3>گونه جدید</h3>
        <AdminForm entity="variant" fixed={{ product_id: id }} label="افزودن گونه"><VariantFields /></AdminForm>
      </section>
    </div>
  </>;
}
