export function asciiDigits(value) {
  return typeof value === "string" ? value.replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660))) : "";
}

export function normalizePhone(value) {
  if (typeof value !== "string" || value.length > 32) return null;
  const local = asciiDigits(value).replace(/[\s()-]/g, "");
  const subscriber = local.replace(/^(?:\+98|0098|98|0)/, "");
  return /^9\d{9}$/.test(subscriber) ? `+98${subscriber}` : null;
}

export function localPhone(value) {
  return value?.startsWith("+98") ? `0${value.slice(3)}` : value;
}
