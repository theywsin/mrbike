import "./globals.css";
import "./uiverse.css";
import "./store-custom.css";
import "./storefront.css";
import { Footer, Header } from "@/components/store-ui";

export const metadata = {
  metadataBase: new URL("https://mrbikebbl.ir"),
  title: { default: "مستر بایک | فروشگاه دوچرخه و تجهیزات", template: "%s | مستر بایک" },
  description: "فروشگاه دوچرخه، قطعات و تجهیزات مستر بایک",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try { if (localStorage.getItem("mrbike-theme") === "dark") document.documentElement.dataset.theme = "dark" } catch {}` }} /></head>
      <body>
        <a href="#main-content" className="skip-link">رفتن به محتوای اصلی</a>
        <Header />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
