import AdminForm from "@/components/admin-form";
import { requireAdmin } from "@/server/admin/access";
import { operationsSettings, operationsId, shippingOptions } from "@/server/commerce/operations";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await operationsSettings();
  return <>
    <h1 className="page-title">تنظیمات سفارش و ارسال</h1>
    <section className="account-panel">
      <AdminForm entity="operations" fixed={{ id: operationsId }}>
        <fieldset className="account-form"><legend>سفارش و پرداخت</legend>
          <label>درگاه پرداخت<select name="gateway" defaultValue={settings.gateway}>
            <option value="environment">مطابق تنظیم محیط</option><option value="sandbox">پرداخت آزمایشی محلی</option>
            <option value="disabled">غیرفعال</option><option value="zarinpal">زرین‌پال</option>
          </select></label>
          <label>آدرس بازگشت درگاه<input name="callback" dir="ltr" maxLength={300} defaultValue={settings.callback} required /></label>
          <label>جایگزینی کد مرچنت زرین‌پال<input name="merchant" type="password" dir="ltr" autoComplete="new-password" maxLength={36} /></label>
          <small>{settings.merchantCipher ? "کد مرچنت ثبت شده است." : "کد مرچنت ثبت نشده است."} برای فعال‌سازی زرین‌پال، دامنهٔ HTTPS و کلید رمزگذاری سرور لازم است.</small>
          <label className="admin-check"><input type="checkbox" name="enabled" defaultChecked={settings.enabled} /> پذیرش سفارش جدید</label>
          <label>حداقل مبلغ نهایی سفارش (ریال)<input name="minimum" inputMode="numeric" defaultValue={settings.minimum} required /></label>
          <label>حداکثر مبلغ نهایی سفارش (ریال)<input name="maximum" inputMode="numeric" defaultValue={settings.maximum ?? ""} placeholder="بدون سقف" /></label>
          <label>نرخ مالیات، از ده‌هزار<input name="rate" type="number" min={0} max={10000} defaultValue={settings.rate} required /></label>
          <small>مثلاً ۹۰۰ برابر با ۹٪ است.</small>
          <label>هزینهٔ جانبی ثابت هر سفارش (ریال)<input name="fee" inputMode="numeric" defaultValue={settings.fee} required /></label>
        </fieldset>
        {shippingOptions.map((base) => {
          const method = { ...base, ...settings.methodSettings[base.id] };
          return <fieldset className="account-form" key={base.id}><legend>{base.id === "pickup" ? "تحویل حضوری" : "ارسال استاندارد"}</legend>
            <label className="admin-check"><input name={base.id + "_enabled"} type="checkbox" defaultChecked={method.enabled !== false} /> فعال</label>
            <label>عنوان<input name={base.id + "_label"} defaultValue={method.label} required maxLength={100} /></label>
            <label>هزینه (ریال)<input name={base.id + "_price"} defaultValue={method.price} inputMode="numeric" required /></label>
            <label>حداقل زمان (روز کاری)<input name={base.id + "_first"} type="number" min={0} max={365} defaultValue={method.businessDays[0]} required /></label>
            <label>حداکثر زمان (روز کاری)<input name={base.id + "_last"} type="number" min={0} max={365} defaultValue={method.businessDays[1]} required /></label>
          </fieldset>;
        })}
        <fieldset className="account-form"><legend>فرستنده برای برچسب مرسوله</legend>
          <label>نام فرستنده<input name="sender_name" maxLength={120} defaultValue={settings.sender.name} /></label>
          <label>نشانی<textarea name="sender_address" rows={2} maxLength={600} defaultValue={settings.sender.address} /></label>
          <label>کد پستی<input name="sender_postal" inputMode="numeric" maxLength={10} defaultValue={settings.sender.postal} /></label>
          <label>موبایل<input name="sender_phone" dir="ltr" maxLength={20} defaultValue={settings.sender.phone} /></label>
        </fieldset>
      </AdminForm>
    </section>
  </>;
}
