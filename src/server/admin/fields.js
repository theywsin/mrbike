import { isUuid } from "@/server/customer";
import { CommerceError } from "@/server/commerce/cart";
import { asciiDigits } from "@/components/phone";

export function invalid() { throw new CommerceError("INVALID_INPUT", 400); }

export function text(value, max, optional = false) {
  if (optional && (value === undefined || value === null)) return "";
  if (typeof value !== "string" || value.length > max || value.includes("\0")) invalid();
  const cleaned = value.trim();
  if (!optional && !cleaned) invalid();
  return cleaned;
}

export function slug(value) {
  const cleaned = text(value, 120);
  if (!/^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u.test(cleaned)) invalid();
  return cleaned;
}

export function uuid(value) {
  if (!isUuid(value)) invalid();
  return value;
}

export function integer(value, max) {
  const string = asciiDigits(String(value));
  if (!/^\d{1,19}$/.test(string) || BigInt(string) > max) invalid();
  return BigInt(string).toString();
}

export function objectField(value) {
  if (!value || Array.isArray(value) || typeof value !== "object") invalid();
  return value;
}

export function bool(value) {
  if (typeof value !== "boolean") invalid();
  return value;
}

export function missing() { throw new CommerceError("NOT_FOUND", 404); }
