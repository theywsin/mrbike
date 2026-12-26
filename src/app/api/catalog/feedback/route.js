import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders } from "@/server/customer";
import { submitFeedback } from "@/server/feedback";
import { CommerceError } from "@/server/commerce/cart";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  try {
    const user = await customerFromHeaders(request.headers);
    if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
    await submitFeedback(user.id, await readSmallJson(request, 8192));
    return privateJson({ ok: true }, 201);
  } catch (error) {
    if (error instanceof CommerceError) return privateJson({ code: error.message }, error.status);
    if (error.code === "23505") return privateJson({ code: "DUPLICATE" }, 409);
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}
