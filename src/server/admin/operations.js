import "server-only";
import { audit } from "./access";
import { integer, invalid, text } from "./fields";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { operationsId, shippingOptions } from "@/server/commerce/operations";
import { authOrigin } from "@/server/auth";
import { encryptMerchant, paymentKeyConfigured } from "@/server/commerce/zarinpal.mjs";
import { asciiDigits, normalizePhone } from "@/components/phone";

const max = 9223372036854775807n;

export function saveOperations(actor, input) {
  const minimum = integer(input.minimum, max);
  const maximum = input.maximum === "" ? null : integer(input.maximum, max);
  if (maximum !== null && BigInt(maximum) < BigInt(minimum)) invalid();
  const enabled = input.enabled === "on";
  const methods = Object.fromEntries(shippingOptions.map(({ id }) => {
    const first = Number(integer(input[id + "_first"], 365n));
    const last = Number(integer(input[id + "_last"], 365n));
    if (last < first) invalid();
    return [id, {
      enabled: input[id + "_enabled"] === "on", label: text(input[id + "_label"], 100),
      price: integer(input[id + "_price"], max), businessDays: [first, last],
    }];
  }));
  const checkout = { enabled, minimum, maximum, rate: integer(input.rate, 10000n), fee: integer(input.fee ?? "0", max), methods };
  const gateway = input.gateway ?? "environment";
  const merchant = text(input.merchant, 36, true);
  const callback = text(input.callback ?? "/api/payment/callback", 300);
  let callbackUrl;
  try { callbackUrl = new URL(callback, authOrigin()); } catch { invalid(); }
  if (!["environment", "disabled", "sandbox", "zarinpal"].includes(gateway) || callbackUrl.origin !== authOrigin() ||
    callbackUrl.pathname !== "/api/payment/callback" || callbackUrl.search || callbackUrl.hash ||
    callbackUrl.username || callbackUrl.password ||
    (gateway === "zarinpal" && (callbackUrl.protocol !== "https:" || !paymentKeyConfigured())) ||
    (merchant && (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(merchant) || !paymentKeyConfigured()))) invalid();
  const sender = {
    name: text(input.sender_name, 120, true), address: text(input.sender_address, 600, true),
    postal: asciiDigits(text(input.sender_postal, 10, true)),
    phone: text(input.sender_phone, 20, true),
  };
  if ((sender.postal && !/^\d{10}$/.test(sender.postal)) || (sender.phone && !normalizePhone(sender.phone))) invalid();
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [current] } = await client.query("SELECT checkout FROM commerce.operations_settings WHERE id=$1 FOR UPDATE", [operationsId]);
    const merchantCipher = merchant ? encryptMerchant(merchant) : current.checkout.merchantCipher;
    if (gateway === "zarinpal" && !merchantCipher) invalid();
    await client.query("UPDATE commerce.operations_settings SET checkout=$2,sender=$3 WHERE id=$1",
      [operationsId, { ...checkout, gateway, callback, merchantCipher }, sender]);
    await audit(client, actor, "operations", operationsId, "save_checkout_settings", { gateway, replacedMerchant: Boolean(merchant) });
    return { id: operationsId };
  });
}
