import ProductList from "@/components/product-list";
import "../product/[slug]/product.css";

export const metadata = { robots: { index: false, follow: false } };

export default function Page({ searchParams }) {
  return <ProductList searchParams={searchParams} compare />;
}
