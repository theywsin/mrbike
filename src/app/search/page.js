import { Suspense } from "react";
import Loading from "@/components/store-loading";
import { CatalogView } from "@/components/catalog-view";
import "./search.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "جست‌وجوی محصولات", robots: { index: false, follow: true } };

export default function SearchPage({ searchParams }) {
  return <Suspense fallback={<Loading />}><CatalogView searchPage searchParams={searchParams} /></Suspense>;
}
