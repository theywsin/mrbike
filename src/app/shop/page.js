import { Suspense } from "react";
import Loading from "@/components/store-loading";
import { CatalogView } from "@/components/catalog-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "فروشگاه", alternates: { canonical: "/shop" } };

export default function ShopPage({ searchParams }) {
  return <Suspense fallback={<Loading />}><CatalogView searchParams={searchParams} /></Suspense>;
}
