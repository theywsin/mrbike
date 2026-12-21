import Link from "next/link";
import { brands, categories, searchCatalog, catalogVariantOptions } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "./store-ui";
import { asciiDigits } from "./phone";
import { number } from "./store-format";

export async function CatalogView({ routeCategory, searchParams, searchPage = false }) {
  const values = await searchParams;
  const get = (key) => typeof values[key] === "string" ? values[key].replaceAll("\0", "") : "";
  const q = get("q").trim().slice(0, 100);
  const category = routeCategory?.slug ?? get("category");
  const brand = get("brand");
  const sort = ["price-up", "price-down", "best-selling"].includes(get("sort")) ? get("sort") : "latest";
  const discounted = get("discounted") === "1";
  const available = get("available") === "1";
  const size = get("size").trim().slice(0, 60);
  const color = get("color").trim().slice(0, 60);
  const amount = (key) => {
    const value = asciiDigits(get(key).trim());
    return /^\d{1,15}$/.test(value) ? value : "";
  };
  const minPrice = amount("minPrice");
  const maxPrice = amount("maxPrice");
  const invalidRange = minPrice && maxPrice && BigInt(minPrice) > BigInt(maxPrice);
  const page = Math.min(100000, Math.max(1, Number.parseInt(get("page"), 10) || 1));
  const path = routeCategory ? `/shop/${encodeURIComponent(routeCategory.slug)}` : searchPage ? "/search" : "/shop";
  const [results, categoryOptions, brandOptions, options] = await Promise.all([
    searchCatalog({ q, category, brand, available, discounted, sort, page,
      min: minPrice ? (BigInt(minPrice) * 10n).toString() : null, max: maxPrice ? (BigInt(maxPrice) * 10n).toString() : null, size, color }), categories(), brands(), catalogVariantOptions(),
  ]);
  const pageLink = (target, omit) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, minPrice, maxPrice, size, color, category: routeCategory ? "" : category, brand, sort: sort === "latest" ? "" : sort, available: available ? "1" : "", discounted: discounted ? "1" : "", page: target === 1 ? "" : target })) {
      if (value && key !== omit) params.set(key, value);
    }
    return `${path}${params.size ? `?${params}` : ""}`;
  };

  const facets = [
    ["q", q],
    ["minPrice", minPrice && `از ${number(BigInt(minPrice))} تومان`],
    ["maxPrice", maxPrice && `تا ${number(BigInt(maxPrice))} تومان`],
    ["size", size],
    ["color", color],
    ["category", categoryOptions.find(({ slug }) => slug === category)?.name ?? category],
    ["brand", brandOptions.find(({ slug }) => slug === brand)?.name ?? brand],
    ["available", available ? "فقط موجود" : ""],
    ["discounted", discounted ? "تخفیف‌دار" : ""],
    ["sort", sort === "best-selling" ? "پرفروش‌ترین" : sort === "price-up" ? "کمترین قیمت" : sort === "price-down" ? "بیشترین قیمت" : ""],
  ].filter(([, label]) => label);

  return (
    <div className={searchPage ? "store-container page-shell search-page" : "store-container page-shell"}>
      <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} />{routeCategory ? <><Link href="/shop">فروشگاه</Link><Icon name="chevron" size={14} />{routeCategory.name}</> : searchPage ? "جست‌وجو" : "فروشگاه"}</nav>
      {searchPage ? <header className="search-intro">
        <h1>جست‌وجوی محصولات</h1>
        <p>دوچرخه، قطعه یا تجهیزات مورد نیازت را پیدا کن.</p>
      </header> : <h1 className="page-title">{routeCategory?.name ?? "فروشگاه"}</h1>}
      {results.demo && <PreviewNotice />}
      {routeCategory && (routeCategory.image_key || routeCategory.description) && <section className="catalog-category-intro" aria-label="معرفی دسته">
        {routeCategory.image_key && <ProductArt image={routeCategory.image_key} alt={routeCategory.image_alt || routeCategory.name} />}
        {routeCategory.description && <p>{routeCategory.description}</p>}
      </section>}
      {routeCategory && <nav className="search-chips category-subnav" aria-label="زیردسته‌ها">
        {categoryOptions.filter(({ parent_slug }) => parent_slug === routeCategory.slug).map(({ slug, name }) =>
          <Link key={slug} href={`/shop/${encodeURIComponent(slug)}`}>{name}</Link>)}
      </nav>}
      <form className="catalog-filters" id="catalog-filters" action={path} method="get">
        <label className="search-field"><span>جست‌وجو</span><span className={searchPage ? "search-input-wrap" : undefined}>
          {searchPage && <Icon name="search" />}
          <input type={searchPage ? "search" : "text"} name="q" dir="auto" maxLength={100} defaultValue={q} placeholder="نام، مدل یا کد کالا" />
        </span></label>
        {!routeCategory && <label>دسته‌بندی<select name="category" defaultValue={category}><option value="">همه دسته‌ها</option>{categoryOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>}
        <label>برند<select name="brand" defaultValue={brand}><option value="">همه برندها</option>{brandOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
        <label>مرتب‌سازی<select name="sort" defaultValue={sort}><option value="latest">تازه‌ترین</option><option value="best-selling">پرفروش‌ترین</option><option value="price-up">کمترین قیمت</option><option value="price-down">بیشترین قیمت</option></select></label>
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
        <fieldset className="catalog-extra-filters">
          <legend>قیمت و ویژگی‌ها</legend>
          <div>
            <label>از قیمت (تومان)<input name="minPrice" inputMode="numeric" maxLength={15} defaultValue={minPrice} /></label>
            <label>تا قیمت (تومان)<input name="maxPrice" inputMode="numeric" maxLength={15} defaultValue={maxPrice} /></label>
            {options.sizes.length > 0 && <label>سایز<select name="size" defaultValue={size}><option value="">همه</option>{options.sizes.map((value) => <option key={value}>{value}</option>)}</select></label>}
            {options.colors.length > 0 && <label>رنگ<select name="color" defaultValue={color}><option value="">همه</option>{options.colors.map((value) => <option key={value}>{value}</option>)}</select></label>}
            <label className="filter-checkbox"><input type="checkbox" name="discounted" value="1" defaultChecked={discounted} />فقط تخفیف‌دار</label>
          </div>
          {invalidRange && <p role="alert" className="account-error">حداقل قیمت باید کمتر از یا برابر حداکثر قیمت باشد.</p>}
        </fieldset>
        <button className="button button-primary" type="submit">{searchPage ? "جست‌وجو" : "اعمال فیلترها"}</button>
      </form>
      {searchPage && !facets.length && categoryOptions.length > 0 && <nav className="search-chips" aria-label="دسته‌های کالا">
        {categoryOptions.slice(0, 6).map(({ slug, name }) => <Link key={slug} href={`/search?${new URLSearchParams({ category: slug })}`}>{name}</Link>)}
      </nav>}
      {searchPage && facets.length > 0 && <nav className="search-chips" aria-label="فیلترهای فعال">
        {facets.map(([key, label]) => <Link key={key} href={pageLink(1, key)} aria-label={`حذف فیلتر ${label}`}>{label} <span aria-hidden="true">×</span></Link>)}
      </nav>}
      <div className="catalog-results">
        <span>{searchPage && q ? <>نتایج «<bdi>{q}</bdi>» · </> : null}{number(results.total)} محصول</span>
        {(q || (category && !routeCategory) || brand || available || discounted || minPrice || maxPrice || size || color || sort !== "latest") && <Link href={path}>پاک کردن فیلترها</Link>}
      </div>
      {results.products.length > 0 ? <div className="product-grid">
        {results.products.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div> : <div className="empty-message">{page > results.pages ? <><p>این صفحه محصولی ندارد.</p><Link href={pageLink(1)}>بازگشت به صفحهٔ اول نتایج</Link></> : searchPage ? <div className="search-empty">
        <Icon name="search" size={38} /><h2>محصولی پیدا نشد</h2>
        <p>نام کوتاه‌تر یا کد کالا را امتحان کن، یا فیلترها را بردار.</p>
        <Link className="button account-secondary" href="/search">نمایش همهٔ محصولات</Link>
      </div> : "محصولی با این فیلترها پیدا نشد."}</div>}
      {results.pages > 1 && <nav className="pagination" aria-label="صفحه‌بندی محصولات">
        {page > 1 && <Link href={pageLink(Math.min(page - 1, results.pages))}>قبلی</Link>}
        <span>صفحهٔ {number(page)} از {number(results.pages)}</span>
        {page < results.pages && <Link href={pageLink(page + 1)}>بعدی</Link>}
      </nav>}
    </div>
  );
}
