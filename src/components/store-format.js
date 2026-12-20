const numberFormatter = new Intl.NumberFormat("fa-IR");

export function number(value) {
  return numberFormatter.format(value);
}

export function priceDisplay(rial) {
  if (rial == null) return "—";
  const value = BigInt(rial);
  const fraction = value % 10n;
  return `${number(value / 10n)}${fraction ? `٫${number(fraction)}` : ""} تومان`;
}
