const numberFormatter = new Intl.NumberFormat("fa-IR");

export function number(value) {
  return numberFormatter.format(value);
}

export function priceDisplay(rial, currency = "IRT") {
  if (rial == null) return "—";
  const value = BigInt(rial);
  if (currency === "IRR") return `${number(value)} ریال`;
  const fraction = value % 10n;
  return `${number(value / 10n)}${fraction ? `٫${number(fraction)}` : ""} تومان`;
}
