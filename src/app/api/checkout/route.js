import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { cartContext } from "@/server/commerce/cart";
import { checkoutQuote, createOrder } from "@/server/commerce/checkout";
import { commerceFailure, commerceResponse } from "@/server/commerce/http";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const input = await readSmallJson(request);
  if (!input || !["quote", "order"].includes(input.action)) return privateJson({ code: "INVALID_INPUT" }, 400);
  try {
    const context = await cartContext();
    if (!context.user) return privateJson({ code: "UNAUTHORIZED" }, 401);
    const run = input.action === "quote" ? checkoutQuote : createOrder;
    return commerceResponse(await run(context, input));
  } catch (error) {
    return commerceFailure(error);
  }
}
