import "./globals.css";
import "./uiverse.css";
import "./store-custom.css";
import "./storefront.css";
import Footer from "@/components/store-footer";
import { Header } from "@/components/store-ui";
import { StoreCurrency } from "@/components/store-price";
import { storeContent } from "@/server/store-content";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const settings = await storeContent();
  return {
    metadataBase: new URL("https://mrbikebbl.ir"),
    title: { default: settings.title, template: "%s | مستر بایک" },
    description: settings.description,
  };
}

export default async function RootLayout({ children }) {
  const settings = await storeContent();
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try { if (localStorage.getItem("mrbike-theme") === "dark") document.documentElement.dataset.theme = "dark" } catch {}` }} /></head>
      <body id="store-top">
        <a href="#main-content" className="skip-link">رفتن به محتوای اصلی</a>
        <Header settings={settings} />
        <StoreCurrency currency={settings.currency}>
          <main id="main-content" tabIndex={-1}>{children}</main>
        </StoreCurrency>
        <Footer settings={settings} />
      </body>
    </html>
  );
}
