import Image from "next/image";
import Link from "next/link";
import bike from "@/art/trail-bike.webp";
import { Icon } from "./store-icon";
import SocialLinks from "./social-links";
import DesignCredit from "./design-credit";
import "./store-footer.css";

function FooterLinks({ settings }) {
  const links = [...settings.footerLinks];
  for (const [href, label] of [["/about", "درباره ما"], ["/contact", "تماس با ما"]]) {
    if (!links.some(item => item.href === href)) links.push({ href, label });
  }

  const groups = [
    { title: "خرید و راهنما", items: [] },
    { title: "همراه مستربایک", items: [] },
  ];
  for (const { href, label } of links) {
    const support = /^\/(account|contact|about|login)(?:[/?#]|$)/.test(href);
    const target = href === "/#categories" && settings.hidden.includes("categories") ? "/shop" : href;
    groups[support ? 1 : 0].items.push({ label, href: target });
  }

  return <div className="footer-links">
    {groups.map(({ title, items }) => items.length > 0 && (
      <nav key={title} aria-label={title}>
        <h2>{title}</h2>
        {items.map(({ label, href }, i) => <Link key={href + ":" + i} href={href}>{label}</Link>)}
      </nav>
    ))}
  </div>;
}

export default function Footer({ settings }) {
  return (
    <footer className="store-footer">
      <div className="store-container">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link href="/" className="store-logo footer-logo" aria-label="صفحهٔ اصلی مستر بایک">
              <Image src={settings.image_key ? "/api/media/" + settings.image_key : "/mrbike-wordmark.png"}
                alt={settings.image_alt || "MR BIKE"} width={864} height={289} />
            </Link>
            {settings.footerText && <p>{settings.footerText}</p>}
            {settings.contactPhone && <a dir="ltr" href={"tel:" + settings.contactPhone.replace(/[^+\d]/g, "")}>{settings.contactPhone}</a>}
            {settings.contactEmail && <a dir="ltr" href={"mailto:" + encodeURIComponent(settings.contactEmail).replace("%40", "@")}>{settings.contactEmail}</a>}
            <SocialLinks links={settings.socialLinks} />
          </div>
          <FooterLinks settings={settings} />
          <div className="footer-trail" aria-hidden="true">
            <Image src={bike} sizes="(max-width: 767px) 42vw, 290px" alt="" draggable={false} />
          </div>
        </div>
        <div className="footer-base">
          <DesignCredit />
          <div className="footer-seal">
            {settings.sealHref ? <a href={settings.sealHref} target="_blank" rel="noopener noreferrer" aria-label="استعلام اینماد مستربایک">
              {settings.seal_key ? <Image src={"/api/media/" + settings.seal_key} alt={settings.seal_alt || "نماد اعتماد الکترونیکی"} width={80} height={80} /> :
                <><Icon name="shield" size={20} /> استعلام اینماد ↗</>}
            </a> : <span><Icon name="shield" size={20} /> جایگاه اینماد</span>}
          </div>
          <a className="footer-top" href="#store-top" aria-label="بازگشت به بالای صفحه">
            <span>بازگشت به بالا</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20V4m-7 7 7-7 7 7" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
