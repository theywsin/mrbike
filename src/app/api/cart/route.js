import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { cartContext, getCart, updateCart } from "@/server/commerce/cart";
import { commerceFailure, commerceResponse } from "@/server/commerce/http";

export async function GET() {
  try {
    return commerceResponse(await getCart(await cartContext()));
  } catch (error) {
    return commerceFailure(error);
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const input = await readSmallJson(request);
  if (!input || !["add", "set"].includes(input.action)) return privateJson({ code: "INVALID_INPUT" }, 400);
  try {
    return commerceResponse(await updateCart(await cartContext(), {
      variantId: input.variantId, quantity: input.quantity, add: input.action === "add",
    }));
  } catch (error) {
    return commerceFailure(error);
  }
}
