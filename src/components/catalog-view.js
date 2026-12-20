import Link from "next/link";
import { brands, categories, searchCatalog } from "@/server/catalog";
import { Icon, PreviewNotice, ProductCard } from "./store-ui";
import { number } from "./store-format";

export async function CatalogView({ routeCategory, searchParams }) {
  const values = await searchParams;
  const get = (key) => typeof values[key] === "string" ? values[key] : "";
  const q = get("q").trim().slice(0, 100);
  const category = routeCategory?.slug ?? get("category");
  const brand = get("brand");
  const sort = ["price-up", "price-down"].includes(get("sort")) ? get("sort") : "latest";
  const available = get("available") === "1";
  const page = Math.min(100000, Math.max(1, Number.parseInt(get("page"), 10) || 1));
  const path = routeCategory ? `/shop/${encodeURIComponent(routeCategory.slug)}` : "/shop";
  const [results, categoryOptions, brandOptions] = await Promise.all([
    searchCatalog({ q, category, brand, available, sort, page }), categories(), brands(),
  ]);
  const pageLink = (target) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, category: routeCategory ? "" : category, brand, sort: sort === "latest" ? "" : sort, available: available ? "1" : "", page: target === 1 ? "" : target })) {
      if (value) params.set(key, value);
    }
    return `${path}${params.size ? `?${params}` : ""}`;
  };

  return (
    <div className="store-container page-shell">
      <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} />{routeCategory ? <><Link href="/shop">فروشگاه</Link><Icon name="chevron" size={14} />{routeCategory.name}</> : "فروشگاه"}</nav>
      <h1 className="page-title">{routeCategory?.name ?? "فروشگاه"}</h1>
      {results.demo && <PreviewNotice />}
      <form className="catalog-filters" id="catalog-filters" action={path} method="get">
        <label className="search-field">جست‌وجو<input name="q" maxLength={100} defaultValue={q} placeholder="نام، مدل یا کد کالا" /></label>
        {!routeCategory && <label>دسته‌بندی<select name="category" defaultValue={category}><option value="">همه دسته‌ها</option>{categoryOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>}
        <label>برند<select name="brand" defaultValue={brand}><option value="">همه برندها</option>{brandOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
        <label>مرتب‌سازی<select name="sort" defaultValue={sort}><option value="latest">تازه‌ترین</option><option value="price-up">کمترین قیمت</option><option value="price-down">بیشترین قیمت</option></select></label>
        <label className="filter-checkbox">
          <span className="store-check">
            <input type="checkbox" name="available" value="1" defaultChecked={available} />
            <span className="store-check-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 4 4 10-10" pathLength="1" />
              </svg>
            </span>
          </span>
          فقط موجود
        </label>
        <button className="button button-primary" type="submit">اعمال فیلترها</button>
      </form>
      <div className="catalog-results">
        <span>{number(results.total)} محصول</span>
        {(q || (category && !routeCategory) || brand || available || sort !== "latest") && <Link href={path}>پاک کردن فیلترها</Link>}
      </div>
      {results.products.length > 0 ? <div className="product-grid">
        {results.products.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div> : <div className="empty-message">{page > results.pages ? <><p>این صفحه محصولی ندارد.</p><Link href={pageLink(1)}>بازگشت به صفحهٔ اول نتایج</Link></> : "محصولی با این فیلترها پیدا نشد."}</div>}
      {results.pages > 1 && <nav className="pagination" aria-label="صفحه‌بندی محصولات">
        {page > 1 && <Link href={pageLink(Math.min(page - 1, results.pages))}>قبلی</Link>}
        <span>صفحهٔ {number(page)} از {number(results.pages)}</span>
        {page < results.pages && <Link href={pageLink(page + 1)}>بعدی</Link>}
      </nav>}
    </div>
  );
}
