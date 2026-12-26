const source = "يك٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹\u200c\u00a0\u202f\ufeffـًٌٍَُِّْٰ";
const target = "یک01234567890123456789    ";

export function normalizeSearchText(value) {
  return Array.from(value, (character) => {
    const index = source.indexOf(character);
    return index === -1 ? character : target[index] ?? "";
  }).join("").replace(/[ \t\n\r\f\v]+/g, " ").trim().toLowerCase();
}

// Only pass SQL expressions defined in code. User input is bound separately.
export function normalizedSearchSql(expression) {
  return `lower(btrim(regexp_replace(translate(${expression}, '${source}', '${target}'), '[[:space:]]+', ' ', 'g')))`;
}
