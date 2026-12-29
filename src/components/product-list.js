import { Price } from "@/components/store-price";
import { RideArt } from "./ride-art";
import Link from "next/link";
import { productBySlug } from "@/server/catalog";
import { Icon, ProductCard } from "./store-ui";

const text = (value) => value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default async function ProductList({ searchParams, compare = false }) {
  const { product = [] } = await searchParams;
  const slugs = [...new Set([product].flat().filter((slug) => typeof slug === "string" && slug && !slug.includes("\0") && slug.length <= 255))].slice(0, compare ? 3 : 30);
  const items = (await Promise.all(slugs.map(productBySlug))).filter(Boolean);
  const specs = [...new Set(items.flatMap((item) => Object.keys(item.specs)))];
  const rows = compare ? [
    ["برند", (item) => text(item.brand)],
    ["مدل", (item) => text(item.model)],
    ["قیمت", (item) => <Price rial={item.price} />],
    ["موجودی", (item) => item.variants.some(({ stock }) => stock > 0) ? "موجود" : "ناموجود"],
    ...specs.map((name) => [name, (item) => text(item.specs[name])]),
  ] : [];

  return <div className="store-container page-shell product-list-page">
    <h1 className="page-title">{compare ? "مقایسهٔ محصولات" : "علاقه‌مندی‌ها"}</h1>
    {items.length === 0 && <div className="list-empty">
      {compare ? <Icon name="layers" size={36} /> : <RideArt name="magnet" />}
      <h2>{compare ? "کالایی برای مقایسه انتخاب نکرده‌اید" : "هنوز محصولی ذخیره نکرده‌اید"}</h2>
      <p>{compare ? "در صفحهٔ هر محصول، گزینهٔ مقایسه را انتخاب کنید. تا سه کالا را می‌توانید کنار هم ببینید." : "در صفحهٔ محصول، آن را به علاقه‌مندی‌ها اضافه کنید تا اینجا ببینید."}</p>
      <Link className="button button-primary" href="/shop">مشاهدهٔ فروشگاه <Icon name="arrow" size={18} /></Link>
    </div>}
    {compare && items.length === 1 && <p>برای مقایسه، دست‌کم یک محصول دیگر اضافه کنید.</p>}
    {compare && items.length > 0 && <div className="product-compare-scroll" role="region" aria-label="جدول مقایسهٔ محصولات" tabIndex={0}>
      <table className="product-compare-table">
        <thead><tr><th scope="col">مشخصات</th>{items.map((item) => <th scope="col" key={item.slug}>
          <Link href={`/product/${encodeURIComponent(item.slug)}`}>{item.title}</Link>
        </th>)}</tr></thead>
        <tbody>{rows.map(([label, value], index) => <tr key={index}>
          <th scope="row">{label}</th>{items.map((item) => <td key={item.slug}><bdi>{value(item)}</bdi></td>)}
        </tr>)}</tbody>
      </table>
    </div>}
    {!compare && items.length > 0 && <div className="product-favorites-grid">{items.map((item) => <ProductCard key={item.slug} product={item} />)}</div>}
    {items.length > 0 && <Link className="button account-secondary" href="/shop">مشاهدهٔ فروشگاه</Link>}
  </div>;
}
