import StoreInfo from "@/components/store-info";

export const metadata = { title: "تماس با ما", alternates: { canonical: "/contact" } };
export default function ContactPage() {
  return <StoreInfo contact />;
}
