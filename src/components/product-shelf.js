import { ProductCard } from "./store-ui";

export default function ProductShelf({ id, title, products, children }) {
  if (!products.length) return null;
  return <section className="product-shelf" aria-labelledby={id}>
    <div className="product-shelf-heading">
      <h2 id={id}>{title}</h2>
      {children}
    </div>
    <div className="product-grid">{products.map((item) => <ProductCard key={item.slug} product={item} />)}</div>
  </section>;
}
