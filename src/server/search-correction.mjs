import { normalizeSearchText } from "./search-normalization.mjs";

function oneEdit(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return oneEdit(b, a);
  let index = 0;
  while (index < a.length && a[index] === b[index]) index++;
  if (a.length < b.length) return a.slice(index) === b.slice(index + 1);
  if (a.slice(index + 1) === b.slice(index + 1)) return true;
  return a[index] === b[index + 1] && a[index + 1] === b[index] && a.slice(index + 2) === b.slice(index + 2);
}

export function correctSearchTerm(query, labels) {
  const tokens = normalizeSearchText(query).split(" ");
  if (tokens.length > 6) return null;
  const word = /^[\p{L}\p{M}]{3,30}$/u;
  const dictionary = new Set(labels.flatMap((label) => normalizeSearchText(label).split(/[^\p{L}\p{M}\p{N}-]+/u)).filter((token) => word.test(token)));
  // Leave identifiers and other known words in the query unchanged.
  const unknown = tokens.filter((token) => word.test(token) && !dictionary.has(token));
  if (unknown.length !== 1) return null;
  let corrected;
  for (const candidate of dictionary) {
    if (!oneEdit(unknown[0], candidate)) continue;
    if (corrected) return null;
    corrected = candidate;
  }
  return corrected ? tokens.map((token) => token === unknown[0] ? corrected : token).join(" ") : null;
}
