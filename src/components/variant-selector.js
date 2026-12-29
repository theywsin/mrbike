"use client";

function matchScore(candidate, current, keys) {
  return keys.filter((key) => candidate.attributes[key] === current.attributes[key]).length;
}

export default function VariantSelector({ variants, selected, onSelect }) {
  const keys = Object.keys(selected?.attributes ?? {});
  const consistent = keys.length > 0 && variants.every(({ attributes }) =>
    Object.keys(attributes).length === keys.length && keys.every((key) =>
      typeof attributes[key] === "string" || typeof attributes[key] === "number" || typeof attributes[key] === "boolean"));
  const unique = new Set(variants.map(({ attributes }) => JSON.stringify(keys.map((key) => attributes[key])))).size === variants.length;

  if (!consistent || !unique) {
    if (variants.length <= 1) return null;
    return <fieldset className="detail-variants">
      <legend>انتخاب تنوع</legend>
      <div>{variants.map((variant) => <label key={variant.id}>
        <input type="radio" name="product-variant" checked={variant.id === selected?.id} onChange={() => onSelect(variant.id)} />
        <span>{Object.values(variant.attributes).join(" / ") || variant.sku}{variant.stock <= 0 && <small>{variant.preorder ? "پیش‌فروش" : "ناموجود"}</small>}</span>
      </label>)}</div>
    </fieldset>;
  }

  return <div className="variant-options">{keys.map((key, index) => {
    const values = [...new Set(variants.map(({ attributes }) => attributes[key]))];
    const otherKeys = keys.filter((name) => name !== key);
    return <fieldset className="detail-variants" key={key}>
      <legend>{key}</legend>
      <div>{values.map((value) => {
        const matches = variants.filter(({ attributes }) => attributes[key] === value);
        function choose() {
          const [best] = matches.toSorted((a, b) => {
            const difference = matchScore(b, selected, otherKeys) - matchScore(a, selected, otherKeys);
            return difference || Number(b.stock > 0) - Number(a.stock > 0);
          });
          onSelect(best.id);
        }
        return <label key={JSON.stringify(value)}>
          <input type="radio" name={"variation-" + index} checked={selected.attributes[key] === value} onChange={choose} />
          <span>{String(value)}{matches.every(({ stock }) => stock <= 0) && <small>{matches.every(({preorder}) => preorder) ? "پیش‌فروش" : "ناموجود"}</small>}</span>
        </label>;
      })}</div>
    </fieldset>;
  })}</div>;
}
