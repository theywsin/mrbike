import "server-only";
import { authOrigin } from "@/server/auth";
import { getDatabase } from "@/server/db";
import { paymentKeyConfigured } from "./zarinpal.mjs";

export function activeGateway(settings) {
  const origin = new URL(authOrigin());
  if (settings.gateway === "zarinpal" && settings.merchantCipher && paymentKeyConfigured() && origin.protocol === "https:") return "zarinpal";
  const sandbox = settings.gateway === "sandbox" ||
    (settings.gateway === "environment" && process.env.PAYMENT_PROVIDER === "sandbox");
  return sandbox && ["127.0.0.1", "localhost"].includes(origin.hostname) ? "sandbox" : null;
}

export const operationsId = "00000000-0000-4000-8000-000000000002";
export const shippingOptions = [
  { id: "standard", label: "ارسال آزمایشی استاندارد", price: "900000", businessDays: [2, 5] },
  { id: "pickup", label: "تحویل آزمایشی حضوری", price: "0", businessDays: [1, 1] },
];

export async function operationsSettings(client = getDatabase(), lock = false) {
  const { rows: [row] } = await client.query(
    `SELECT checkout,sender FROM commerce.operations_settings WHERE id=$1 ${lock ? "FOR SHARE" : ""}`, [operationsId],
  );
  const checkout = row.checkout;
  const methods = shippingOptions.map((option) => ({ ...option, ...checkout.methods?.[option.id] }))
    .filter(({ enabled }) => enabled !== false);
  return {
    gateway: checkout.gateway ?? "environment", callback: checkout.callback ?? "/api/payment/callback",
    merchantCipher: checkout.merchantCipher ?? null,
    enabled: checkout.enabled ?? true, minimum: checkout.minimum ?? "0", maximum: checkout.maximum ?? null,
    rate: checkout.rate ?? process.env.CHECKOUT_TAX_BPS ?? "0", fee: checkout.fee ?? "0",
    methods, methodSettings: checkout.methods ?? {},
    sender: row.sender,
  };
}
