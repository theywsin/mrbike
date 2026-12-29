import Image from "next/image";
import Link from "next/link";
import AdminForm from "@/components/admin-form";
import { requireAdmin } from "@/server/admin/access";
import { homeBenefits, homeSections, storeContent } from "@/server/store-content";

export default async function StoreContentAdmin() {
  await requireAdmin();
  const settings = await storeContent();
  const images = [
    ["logo", "لوگوی اصلی", settings.image_key, settings.image_alt],
    ["mobile-logo", "لوگوی موبایل", settings.mobile_key, settings.mobile_alt],
    ["seal", "تصویر اینماد", settings.seal_key, settings.seal_alt],
  ];
  return <>
    <h1 className="page-title">تنظیمات محتوای سایت</h1>
    <Link href="/admin/campaigns" className="button account-secondary">مدیریت بنرهای صفحهٔ اصلی</Link>
    <a className="button account-secondary" href="#enamad">اینماد فوتر</a>
    <div className="admin-grid">
      <section className="account-panel">
        <h2>صفحهٔ اصلی و فوتر</h2>
        <AdminForm entity="store_content" fixed={{ id: settings.id }}>
          <label>عنوان سایت<input name="title" defaultValue={settings.title} maxLength={120} required /></label>
          <label>توضیحات سایت<textarea name="description" rows={3} defaultValue={settings.description} maxLength={250} required /></label>
          <fieldset id="pages"><legend>درباره ما و تماس با ما</legend>
            <label>متن درباره ما<textarea name="about_text" rows={6} defaultValue={settings.aboutText} maxLength={4000} required /></label>
            <Link className="account-text-button" href="/about" target="_blank">مشاهدهٔ درباره ما ↗</Link>
            <label>متن تماس با ما<textarea name="contact_text" rows={5} defaultValue={settings.contactText} maxLength={4000} required /></label>
            <Link className="account-text-button" href="/contact" target="_blank">مشاهدهٔ تماس با ما ↗</Link>
            <small>تلفن، ایمیل و شبکه‌های اجتماعی از بخش تماس و نمایش قیمت خوانده می‌شوند.</small>
          </fieldset>
          <label>متن فوتر<textarea name="footer_text" rows={3} defaultValue={settings.footerText} maxLength={500} /></label>
          <label>پیوندهای فوتر (عنوان | نشانی، هر پیوند در یک خط)
            <textarea name="footer_links" rows={7} maxLength={4500} defaultValue={settings.footerLinks.map(({ label, href }) => label + " | " + href).join("\n")} />
          </label>
          <fieldset><legend>تماس و نمایش قیمت</legend>
            <label>تلفن تماس<input name="contact_phone" type="tel" dir="ltr" maxLength={25} defaultValue={settings.contactPhone} /></label>
            <label>ایمیل تماس<input name="contact_email" type="email" dir="ltr" maxLength={254} defaultValue={settings.contactEmail} /></label>
            <label>شبکه‌های اجتماعی (عنوان | نشانی HTTPS، هر پیوند در یک خط)
              <textarea name="social_links" rows={3} maxLength={4500} defaultValue={settings.socialLinks.map(({ label, href }) => label + " | " + href).join("\n")} />
            </label>
            <label>واحد نمایش قیمت<select name="currency" defaultValue={settings.currency}><option value="IRT">تومان</option><option value="IRR">ریال</option></select></label>
          </fieldset>
          <label id="enamad">لینک استعلام اینماد<input name="seal_href" type="url" dir="ltr" defaultValue={settings.sealHref} maxLength={400} placeholder="https://trustseal.enamad.ir/…" /></label>
          <small>لینک HTTPS پنل اینماد را ذخیره کنید تا استعلام در فوتر فعال شود. <a className="account-text-button" href="#enamad-image">بارگذاری تصویر نماد</a></small>
          <label>فاصلهٔ تعویض بنر به ثانیه (صفر برای حالت دستی)<input name="slide_seconds" type="number" min={0} max={60} defaultValue={settings.slideSeconds} required /></label>
          <fieldset><legend>بخش‌های صفحهٔ اصلی</legend>{Object.entries(homeSections).map(([key, label]) => <div key={key}>
            <label className="admin-check"><input type="checkbox" name={"show_" + key} defaultChecked={!settings.hidden.includes(key)} />نمایش {label}</label>
            {!["hero","search"].includes(key) && <label>عنوان {label}<input name={"title_" + key} maxLength={100} defaultValue={settings.sectionTitles[key]} /></label>}
          </div>)}</fieldset>
          <fieldset><legend>مزایا و خبرنامه</legend>
            {Object.entries(homeBenefits).map(([icon, label]) => <label key={icon}>{label}<input name={"benefit_" + icon} maxLength={100} defaultValue={settings.benefits[icon]} /></label>)}
            <label>متن خبرنامه<textarea name="newsletter_text" rows={2} maxLength={240} defaultValue={settings.newsletterText} /></label>
          </fieldset>
        </AdminForm>
      </section>
      <section className="account-panel">
        <h2>لوگو و نشان فروشگاه</h2>
        {images.map(([slot, label, key, alt]) => <section key={slot} id={slot === "seal" ? "enamad-image" : undefined} className="admin-details">
          <h3>{label}</h3>
          {slot === "seal" && <p>تصویر پس از ذخیرهٔ <a href="#enamad" className="account-text-button">لینک استعلام</a> در فوتر نمایش داده می‌شود.</p>}
          {key && <Image src={"/api/media/" + key} alt={alt} width={160} height={80} />}
          <AdminForm media fixed={{ store: settings.id, slot, action: "upload" }} label="بارگذاری">
            <label>{label}<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /></label>
            <label>متن جایگزین<input name="alt" maxLength={240} defaultValue={alt} /></label>
          </AdminForm>
          {key && <AdminForm media fixed={{ store: settings.id, slot, action: "remove" }} label="برداشتن تصویر" />}
        </section>)}
      </section>
    </div>
  </>;
}
