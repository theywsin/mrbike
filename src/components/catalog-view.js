import { RideArt } from "./ride-art";
import Link from "next/link";
import { brands, categories, searchCatalog, catalogCorrection, catalogVariantOptions, categoryFacetOptions } from "@/server/catalog";
import { Icon, PreviewNotice, ProductArt, ProductCard } from "./store-ui";
import { asciiDigits } from "./phone";
import { number } from "./store-format";

export async function CatalogView({ routeCategory, routeBrand, searchParams, searchPage = false }) {
  const values = await searchParams;
  const get = (key) => typeof values[key] === "string" ? values[key].replaceAll("\0", "") : "";
  const q = get("q").trim().slice(0, 100);
  const category = routeCategory?.slug ?? get("category");
  const brand = routeBrand?.slug ?? get("brand");
  const sort = ["price-up", "price-down", "best-selling", "popular"].includes(get("sort")) ? get("sort") : "latest";
  const minRating = /^[1-5]$/.test(get("minRating")) ? Number(get("minRating")) : null;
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
  const path = routeBrand ? `/brands/${encodeURIComponent(routeBrand.slug)}` : routeCategory ? `/shop/${encodeURIComponent(routeCategory.slug)}` : searchPage ? "/search" : "/shop";
  const intro = routeBrand ?? routeCategory;
  const categoryOptions = await categories();
  const keys = (routeCategory ?? categoryOptions.find(({ slug }) => slug === category))?.filter_keys ?? [];
  const attributes = Object.fromEntries(keys.map((key) => [key, get(`attr:${key}`).slice(0, 100)]).filter(([, value]) => value));
  const input = {
    q, category, brand, available, discounted, sort, page, size, color, attributes, minRating,
    min: minPrice ? (BigInt(minPrice) * 10n).toString() : null,
    max: maxPrice ? (BigInt(maxPrice) * 10n).toString() : null,
  };
  const [results, brandOptions, options, categoryFacets] = await Promise.all([
    searchCatalog(input), brands(), catalogVariantOptions(), categoryFacetOptions(category, keys),
  ]);
  const matchVariant = Boolean(q || size || color || discounted || minPrice || maxPrice || Object.keys(attributes).length);
  const correction = invalidRange ? null : await catalogCorrection(input, results);
  const pageLink = (target, omit, query = q) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ q: query, minPrice, maxPrice, minRating, size, color, category: routeCategory ? "" : category, brand: routeBrand ? "" : brand, sort: sort === "latest" ? "" : sort, available: available ? "1" : "", discounted: discounted ? "1" : "", page: target === 1 ? "" : target })) {
      if (value && key !== omit) params.set(key, value);
    }
    for (const [key, value] of Object.entries(attributes)) {
      if (`attr:${key}` !== omit) params.set(`attr:${key}`, value);
    }
    return `${path}${params.size ? `?${params}` : ""}`;
  };

  const facets = [
    ["q", q],
    ["minRating", minRating && `امتیاز ${number(minRating)} از ۵ یا بیشتر`],
    ...Object.entries(attributes).map(([key, value]) => [`attr:${key}`, `${key}: ${value}`]),
    ["minPrice", minPrice && `از ${number(BigInt(minPrice))} تومان`],
    ["maxPrice", maxPrice && `تا ${number(BigInt(maxPrice))} تومان`],
    ["size", size],
    ["color", color],
    ["category", !routeCategory && (categoryOptions.find(({ slug }) => slug === category)?.name ?? category)],
    ["brand", !routeBrand && (brandOptions.find(({ slug }) => slug === brand)?.name ?? brand)],
    ["available", available ? "فقط موجود" : ""],
    ["discounted", discounted ? "تخفیف‌دار" : ""],
    ["sort", sort === "best-selling" ? "پرفروش‌ترین" : sort === "popular" ? "بیشترین دیدگاه" : sort === "price-up" ? "کمترین قیمت" : sort === "price-down" ? "بیشترین قیمت" : ""],
  ].filter(([, label]) => label);

  return (
    <div className={searchPage ? "store-container page-shell search-page" : "store-container page-shell"}>
      <nav className="breadcrumbs" aria-label="مسیر صفحه"><Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} />{intro ? <><Link href="/shop">فروشگاه</Link><Icon name="chevron" size={14} />{intro.name}</> : searchPage ? "جست‌وجو" : "فروشگاه"}</nav>
      {searchPage ? <header className="search-intro">
        <h1>جست‌وجوی محصولات</h1>
        <p>دوچرخه، قطعه یا تجهیزات مورد نیازت را پیدا کن.</p>
      </header> : <h1 className="page-title">{intro?.name ?? "فروشگاه"}</h1>}
      {results.demo && <PreviewNotice />}
      {intro && (intro.image_key || intro.description) && <section className="catalog-category-intro" aria-label={routeBrand ? "معرفی برند" : "معرفی دسته"}>
        {intro.image_key && <ProductArt image={intro.image_key} alt={intro.image_alt || intro.name} />}
        {intro.description && <p>{intro.description}</p>}
      </section>}
      {routeCategory && <nav className="search-chips category-subnav" aria-label="زیردسته‌ها">
        {categoryOptions.filter(({ parent_slug }) => parent_slug === routeCategory.slug).map(({ slug, name }) =>
          <Link key={slug} href={`/shop/${encodeURIComponent(slug)}`}>{name}</Link>)}
      </nav>}
      <form key={pageLink(1)} className="catalog-filters catalog-tools" id="catalog-filters" action={path} method="get">
        <label className="search-field"><span>جست‌وجو</span><span className="search-input-wrap">
          <Icon name="search" />
          <input type={searchPage ? "search" : "text"} name="q" enterKeyHint="search" dir={q ? "auto" : "rtl"} maxLength={100} defaultValue={q} placeholder="نام، مدل یا کد کالا" />
        </span></label>
        <details className="catalog-options" open={Boolean(invalidRange)}>
          <summary><Icon name="filters" size={19} />فیلتر و ترتیب <Icon name="chevron" size={16} /></summary>
          <div className="catalog-option-grid">
            {!routeCategory && <label>دسته‌بندی<select name="category" defaultValue={category}><option value="">همه دسته‌ها</option>{categoryOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>}
            {!routeBrand && <label>برند<select name="brand" defaultValue={brand}><option value="">همه برندها</option>{brandOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>}
            <label>مرتب‌سازی<select name="sort" defaultValue={sort}><option value="latest">تازه‌ترین</option><option value="best-selling">پرفروش‌ترین</option><option value="popular">بیشترین دیدگاه</option><option value="price-up">کمترین قیمت</option><option value="price-down">بیشترین قیمت</option></select></label>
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
            <details className="catalog-extra-filters" open={Boolean(minPrice || maxPrice || minRating || size || color || discounted || Object.keys(attributes).length)}>
              <summary>فیلترهای بیشتر <span>قیمت، امتیاز و ویژگی‌ها</span></summary>
              <div>
                <label>از قیمت (تومان)<input name="minPrice" inputMode="numeric" maxLength={15} defaultValue={minPrice} /></label>
                <label>تا قیمت (تومان)<input name="maxPrice" inputMode="numeric" maxLength={15} defaultValue={maxPrice} /></label>
                <label>حداقل امتیاز<select name="minRating" defaultValue={minRating ?? ""}>
                  <option value="">همهٔ امتیازها</option>
                  {[1, 2, 3, 4, 5].map((rating) => <option value={rating} key={rating}>{number(rating)} از ۵ یا بیشتر</option>)}
                </select></label>
                {options.sizes.length > 0 && <label>سایز<select name="size" defaultValue={size}><option value="">همه</option>{options.sizes.map((value) => <option key={value}>{value}</option>)}</select></label>}
                {options.colors.length > 0 && <label>رنگ<select name="color" defaultValue={color}><option value="">همه</option>{options.colors.map((value) => <option key={value}>{value}</option>)}</select></label>}
                {categoryFacets.map(({ key, values }) => <label key={key}>{key}
                  <select name={`attr:${key}`} defaultValue={attributes[key] ?? ""}>
                    <option value="">همه</option>
                    {attributes[key] && !values.includes(attributes[key]) && <option>{attributes[key]}</option>}
                    {values.map((value) => <option key={value}>{value}</option>)}
                  </select>
                </label>)}
                <label className="filter-checkbox"><input type="checkbox" name="discounted" value="1" defaultChecked={discounted} />فقط تخفیف‌دار</label>
              </div>
              {invalidRange && <p role="alert" className="account-error">حداقل قیمت باید کمتر از یا برابر حداکثر قیمت باشد.</p>}
            </details>
          </div>
        </details>
        <button className="button button-primary" type="submit"><span>جست‌وجو</span><span>اعمال فیلترها</span></button>
      </form>
      {!routeCategory && !facets.length && categoryOptions.length > 0 && <nav className="search-chips" aria-label="دسته‌های کالا">
        {categoryOptions.slice(0, 6).map(({ slug, name }) => <Link key={slug} href={searchPage ? `/search?${new URLSearchParams({ category: slug })}` : `/shop/${encodeURIComponent(slug)}`}>{name}</Link>)}
      </nav>}
      {facets.length > 0 && <nav className="search-chips" aria-label="فیلترهای فعال">
        {facets.map(([key, label]) => <Link key={key} href={pageLink(1, key)} aria-label={`حذف فیلتر ${label}`}>{label} <span aria-hidden="true">×</span></Link>)}
      </nav>}
      <div className="catalog-results">
        <span>{searchPage && q ? <>نتایج «<bdi>{q}</bdi>» · </> : null}{number(results.total)} محصول</span>
        {(q || (category && !routeCategory) || (brand && !routeBrand) || available || discounted || minRating || minPrice || maxPrice || size || color || Object.keys(attributes).length > 0 || sort !== "latest") && <Link href={path}>پاک کردن فیلترها</Link>}
      </div>
      {correction && <p className="search-correction">منظورتان <Link href={pageLink(1, null, correction)}><bdi>{correction}</bdi></Link> بود؟</p>}
      {results.products.length > 0 ? <div className="product-grid">
        {results.products.map((product) => <ProductCard key={product.slug + ":" + product.variant_id} product={product} matchVariant={matchVariant} />)}
      </div> : <div className="empty-message">{page > results.pages ? <><p>این صفحه محصولی ندارد.</p><Link href={pageLink(1)}>بازگشت به صفحهٔ اول نتایج</Link></> : searchPage ? <div className="search-empty">
        <RideArt name="turn" /><h2>محصولی پیدا نشد</h2>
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
