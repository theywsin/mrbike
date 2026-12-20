import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { cartContext } from "@/server/commerce/cart";
import { commerceFailure } from "@/server/commerce/http";
import { submitSandbox } from "@/server/commerce/payment";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const input = await readSmallJson(request);
  if (!input) return privateJson({ code: "INVALID_INPUT" }, 400);
  try {
    const { user } = await cartContext();
    if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
    await submitSandbox(input.authority, user.id, input.outcome);
    return privateJson({ callback: `/api/payment/callback?authority=${input.authority}` });
  } catch (error) {
    return commerceFailure(error);
  }
}
