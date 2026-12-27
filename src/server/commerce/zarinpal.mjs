import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function paymentKeyConfigured() {
  return /^[\da-f]{64}$/i.test(process.env.PAYMENT_CONFIG_KEY ?? "");
}

function key() {
  if (!paymentKeyConfigured()) throw new Error("PAYMENT_CONFIG_KEY");
  return Buffer.from(process.env.PAYMENT_CONFIG_KEY, "hex");
}

export function encryptMerchant(merchant) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(merchant, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

function readMerchant(value) {
  const [iv, tag, data] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function zarinpalAuthority(value) {
  return typeof value === "string" && /^[A-Z0-9]{36}$/i.test(value);
}

export const zarinpalUrl = (authority) => "https://www.zarinpal.com/pg/StartPay/" + encodeURIComponent(authority);

async function call(method, merchant, amount, fields, transport) {
  const parsedAmount = Number(amount);
  if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) throw new Error("PAYMENT_AMOUNT");
  const response = await transport("https://api.zarinpal.com/pg/v4/payment/" + method + ".json", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
    body: JSON.stringify({ merchant_id: readMerchant(merchant), amount: parsedAmount, ...fields }),
  });
  const result = await response.json();
  if (!response.ok && !result?.errors?.code) throw new Error("PAYMENT_PROVIDER");
  return result;
}

export async function requestZarinpal(merchant, order, callback, transport = fetch) {
  const { data } = await call("request", merchant, order.total_irr, {
    currency: "IRR", callback_url: callback, description: "سفارش " + order.id,
  }, transport);
  if (data?.code !== 100 || !zarinpalAuthority(data.authority)) throw new Error("PAYMENT_REQUEST");
  return data.authority;
}

export async function verifyZarinpal(merchant, authority, amount, transport = fetch) {
  const { data } = await call("verify", merchant, amount, { authority }, transport);
  if (![100, 101].includes(data?.code)) return null;
  const ref = data.ref_id;
  const reference = (typeof ref === "string" || Number.isSafeInteger(ref)) && /^[1-9]\d{0,30}$/.test(String(ref))
    ? String(ref) : null;
  return { outcome: "paid", reference, amount_irr: amount };
}
