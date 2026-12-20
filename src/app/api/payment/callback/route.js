import { authOrigin } from "@/server/auth";
import { privateJson } from "@/server/auth/http";
import { commerceFailure } from "@/server/commerce/http";
import { reconcilePayment } from "@/server/commerce/payment";

export async function GET(request) {
  try {
    const authority = new URL(request.url).searchParams.get("authority");
    const id = await reconcilePayment(authority);
    if (!id) return privateJson({ code: "NOT_FOUND" }, 404);
    return new Response(null, {
      status: 303,
      headers: { Location: new URL(`/account/orders/${id}`, authOrigin()).href, "Cache-Control": "no-store" },
    });
  } catch (error) {
    return commerceFailure(error);
  }
}
