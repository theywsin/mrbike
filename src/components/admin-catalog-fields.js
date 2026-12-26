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
    <label>توضیحات<textarea name="description" rows={3} maxLength={2500} defaultValue={product?.description} /></label>
    <fieldset className="account-form">
      <legend>گارانتی و مرجوعی</legend>
      <label>شرایط گارانتی<textarea name="warranty_text" rows={3} maxLength={1200} defaultValue={product?.warranty_text} /></label>
      <label>شرایط مرجوعی<textarea name="return_policy_text" rows={3} maxLength={1200} defaultValue={product?.return_policy_text} /></label>
    </fieldset>
    <label>مشخصات (JSON)<textarea name="specs" dir="ltr" rows={2} defaultValue={JSON.stringify(product?.specs ?? {}, null, 2)} /></label>
    <label className="admin-check"><input name="active" type="checkbox" defaultChecked={product?.active ?? false} /> نمایش در فروشگاه</label>
  </>;
}

export function VariantFields({ variant }) {
  return <>
    <label>کد کالا<input name="sku" dir="ltr" maxLength={100} defaultValue={variant?.sku} required /></label>
    <label>ویژگی‌ها (JSON)<textarea name="attributes" dir="ltr" rows={2} defaultValue={JSON.stringify(variant?.attributes ?? {}, null, 2)} /></label>
    <label>قیمت فروش (ریال)<input name="price_irr" inputMode="numeric" dir="ltr" defaultValue={variant?.price_irr} required /></label>
    <label>قیمت پیش از تخفیف (ریال)<input name="compare_at_irr" inputMode="numeric" dir="ltr" defaultValue={variant?.compare_at_irr ?? ""} /></label>
    <label>موجودی کل<input name="on_hand" inputMode="numeric" dir="ltr" defaultValue={variant?.on_hand ?? 0} required /></label>
    {variant?.reserved > 0 && <p>رزروشده: {variant.reserved}</p>}
    <label className="admin-check"><input type="checkbox" name="active" defaultChecked={variant?.active ?? true} /> قابل فروش</label>
  </>;
}
