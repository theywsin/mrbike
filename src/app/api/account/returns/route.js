import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders } from "@/server/customer";
import { CommerceError } from "@/server/commerce/cart";
import { changeCustomerReturn } from "@/server/returns";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  try {
    const customer = await customerFromHeaders(request.headers);
    if (!customer) return privateJson({ code: "UNAUTHORIZED" }, 401);
    await changeCustomerReturn(customer.id, await readSmallJson(request, 4096));
    return privateJson({ ok: true });
  } catch (error) {
    if (error instanceof CommerceError) return privateJson({ code: error.message }, error.status);
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}
