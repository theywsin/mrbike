import { cartComplements } from "@/server/catalog";
import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { cartContext, getCart, updateCart, swapCartVariant, changeCartOptions } from "@/server/commerce/cart";
import { commerceFailure, commerceResponse } from "@/server/commerce/http";

async function respond(snapshot) {
  const cart = await snapshot;
  const complements = await cartComplements(cart.lines).catch((error) => {
    console.error("Cart recommendations unavailable", error?.code ?? "unknown");
    return [];
  });
  return commerceResponse({ ...cart, complements });
}

export async function GET() {
  try {
    return await respond(getCart(await cartContext()));
  } catch (error) {
    return commerceFailure(error);
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const input = await readSmallJson(request);
  if (!input || !["add", "set", "swap", "coupon", "estimate"].includes(input.action)) return privateJson({ code: "INVALID_INPUT" }, 400);
  try {
    const context = await cartContext();
    if (input.action === "swap") return await respond(swapCartVariant(context, input));
    if (["coupon", "estimate"].includes(input.action)) return await respond(changeCartOptions(context, input));
    return await respond(updateCart(context, {
      variantId: input.variantId, quantity: input.quantity, shipping: input.shipping, add: input.action === "add",
    }));
  } catch (error) {
    return commerceFailure(error);
  }
}
