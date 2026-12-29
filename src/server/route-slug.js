// Next may supply a percent-encoded segment for Persian links.
export function routeSlug(value) {
  try {
    return decodeURIComponent(value).normalize("NFC");
  } catch {
    return value;
  }
}
