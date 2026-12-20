import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { cartContext } from "@/server/commerce/cart";
import { commerceFailure, commerceResponse } from "@/server/commerce/http";
import { resumePayment } from "@/server/commerce/payment";

export async function POST(request, { params }) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const input = await readSmallJson(request);
  if (!input || !["retry", "cancel"].includes(input.action)) return privateJson({ code: "INVALID_INPUT" }, 400);
  try {
    const { user } = await cartContext();
    if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
    return commerceResponse(await resumePayment(user.id, (await params).id, input.action === "cancel"));
  } catch (error) {
    return commerceFailure(error);
  }
}
