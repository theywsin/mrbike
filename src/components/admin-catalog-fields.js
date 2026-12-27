"use client";

import { useState } from "react";
import MarkdownEditor from "./markdown-editor";

export function ProductFields({ product, choices }) {
  return <>
    <label>عنوان<input name="title" defaultValue={product?.title} maxLength={180} required /></label>
    <label>شناسه نشانی<input name="slug" dir="ltr" defaultValue={product?.slug} maxLength={120} required /></label>
    <label>دسته‌بندی<select name="category_id" defaultValue={product?.category_id ?? ""} required>
      <option value="">انتخاب دسته</option>
      {choices.categories.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
    </select></label>
    <label>برند<select name="brand_id" defaultValue={product?.brand_id ?? ""}>
      <option value="">بدون برند</option>
      {choices.brands.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
    </select></label>
    <fieldset className="account-form"><legend>توضیحات محصول</legend><MarkdownEditor name="description" initial={product?.description} /></fieldset>
    <fieldset className="account-form">
      <legend>گارانتی و مرجوعی</legend>
      <label>شرایط گارانتی<textarea name="warranty_text" rows={3} maxLength={1200} defaultValue={product?.warranty_text} /></label>
      <label>شرایط مرجوعی<textarea name="return_policy_text" rows={3} maxLength={1200} defaultValue={product?.return_policy_text} /></label>
    </fieldset>
    <label>مشخصات (JSON)<textarea name="specs" dir="ltr" rows={2} defaultValue={JSON.stringify(product?.specs ?? {}, null, 2)} /></label>
    <label className="admin-check"><input name="active" type="checkbox" defaultChecked={product?.active ?? false} /> نمایش در فروشگاه</label>
  </>;
}

export function InitialImageFields({ alt = true }) {
  return <fieldset className="account-form"><legend>تصویر شاخص</legend>
    <label>تصویر PNG، JPEG یا WebP تا ۱۰ مگابایت<input name="initial_image" type="file" accept="image/png,image/jpeg,image/webp" /></label>
    {alt && <label>متن جایگزین تصویر<input name="initial_image_alt" maxLength={240} /></label>}
  </fieldset>;
}

function AttributeInputs({ attributes, prefix }) {
  const [rows, setRows] = useState(() => {
    const entries = Object.entries(attributes ?? {});
    return (entries.length ? entries : [["", ""]]).map(([key, value], id) => ({ id, key, value }));
  });
  return <fieldset className="account-form"><legend>ویژگی‌های تنوع</legend>
    {rows.map(({ id, key, value }) => <div key={id} className="admin-grid">
      <label>نام ویژگی<input name={prefix + "attribute_key"} placeholder="رنگ" maxLength={60} defaultValue={key} /></label>
      <label>مقدار<input name={prefix + "attribute_value"} placeholder="آبی" maxLength={100} defaultValue={typeof value === "string" ? value : JSON.stringify(value)} /></label>
      <input type="hidden" name={prefix + "attribute_original"} value={typeof value === "string" ? "" : JSON.stringify(value)} />
      {rows.length > 1 && <button className="button account-secondary" type="button" onClick={() => setRows((current) => current.filter((row) => row.id !== id))}>حذف ویژگی</button>}
    </div>)}
    {rows.length < 10 && <button className="button account-secondary" type="button" onClick={() => setRows((current) => [...current,
      { id: Math.max(...current.map(({ id }) => id)) + 1, key: "", value: "" }])}>افزودن ویژگی</button>}
  </fieldset>;
}

export function NewProductVariants() {
  const [kind, setKind] = useState("simple");
  const [rows, setRows] = useState([0]);
  return <fieldset className="account-form"><legend>نوع محصول و قیمت‌گذاری</legend>
    <label>نوع محصول<select name="product_kind" value={kind} onChange={(event) => { setKind(event.target.value); setRows([0]); }}>
      <option value="simple">محصول ساده</option><option value="variable">محصول متغیر</option>
    </select></label>
    {rows.map((id, index) => <fieldset className="account-form" key={id}><legend>{kind === "simple" ? "قیمت و موجودی" : `تنوع ${index + 1}`}</legend>
      <VariantFields prefix={`variant_${id}_`} withAttributes={kind === "variable"} />
      {kind === "variable" && <>
        <label>تصویر اختصاصی تنوع<input name={`variant_${id}_image_file`} type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <label>متن جایگزین تصویر تنوع<input name={`variant_${id}_image_alt`} maxLength={240} /></label>
      </>}
      {rows.length > 1 && <button className="button account-secondary" type="button" onClick={() => setRows((current) => current.filter((row) => row !== id))}>حذف تنوع</button>}
    </fieldset>)}
    {kind === "variable" && rows.length < 25 && <button className="button account-secondary" type="button"
      onClick={() => setRows((current) => [...current, Math.max(...current) + 1])}>افزودن تنوع</button>}
  </fieldset>;
}

export function VariantFields({ variant, prefix = "", withAttributes = true }) {
  return <>
    <label>کد کالا<input name={prefix + "sku"} dir="ltr" maxLength={100} defaultValue={variant?.sku} required /></label>
    {withAttributes && <AttributeInputs attributes={variant?.attributes} prefix={prefix} />}
    <label>قیمت فروش (ریال)<input name={prefix + "price_irr"} inputMode="numeric" dir="ltr" defaultValue={variant?.price_irr} required /></label>
    <label>قیمت پیش از تخفیف (ریال)<input name={prefix + "compare_at_irr"} inputMode="numeric" dir="ltr" defaultValue={variant?.compare_at_irr ?? ""} /></label>
    <label>موجودی کل<input name={prefix + "on_hand"} inputMode="numeric" dir="ltr" defaultValue={variant?.on_hand ?? 0} required /></label>
    <fieldset className="account-form"><legend>وزن و ابعاد بسته</legend>
      {[["weight_g", "وزن (گرم)"], ["length_mm", "طول (میلی‌متر)"], ["width_mm", "عرض (میلی‌متر)"], ["height_mm", "ارتفاع (میلی‌متر)"]]
        .map(([key, label]) => <label key={key}>{label}<input name={prefix + key} type="number" min={1} max={2147483647} defaultValue={variant?.[key] ?? ""} /></label>)}
    </fieldset>
    {variant?.reserved > 0 && <p>رزروشده: {variant.reserved}</p>}
    <label className="admin-check"><input type="checkbox" name={prefix + "active"} defaultChecked={variant?.active ?? true} /> نمایش این تنوع</label>
    <label className="admin-check"><input type="checkbox" name={prefix + "preorder"} defaultChecked={variant?.preorder ?? false} /> پیش‌فروش (نمایش بدون خرید آنلاین)</label>
  </>;
}
