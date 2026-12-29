import Link from "next/link";
import { storeContent } from "@/server/store-content";
import { Riders } from "./ride-art";
import { Icon } from "./store-icon";
import "./store-info.css";

export default async function StoreInfo({ contact = false }) {
  const settings = await storeContent();
  const title = contact ? "تماس با ما" : "درباره ما";
  const { contactPhone, contactEmail, socialLinks } = settings;
  return <article className="store-container page-shell store-info">
    <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} />{title}</nav>
    <div className="info-layout">
      <div className="info-copy">
        <h1 className="page-title">{title}</h1>
        <p>{contact ? settings.contactText : settings.aboutText}</p>
        {contact && <div className="info-channels">
          {contactPhone && <a href={"tel:" + contactPhone.replace(/[^+\d]/g,"")}>تلفن <bdi dir="ltr">{contactPhone}</bdi></a>}
          {contactEmail && <a href={"mailto:" + encodeURIComponent(contactEmail).replace("%40","@")}>ایمیل <bdi dir="ltr">{contactEmail}</bdi></a>}
          {socialLinks.map(({href,label},i) => <a key={i} href={href}>{label} ↗</a>)}
        </div>}
        <div className="info-actions">
          <Link className="button button-primary" href={contact ? "/account/orders/track" : "/shop"}>{contact ? "پیگیری سفارش" : "مشاهدهٔ فروشگاه"}<Icon name="arrow" size={18}/></Link>
          <Link className="button" href={contact ? "/guide" : "/contact"}>{contact ? "راهنمای خرید" : "تماس با ما"}</Link>
        </div>
      </div>
      <div className={contact ? "info-art info-cycling" : "info-art"}><Riders cycling={contact} /></div>
    </div>
  </article>;
}
