import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders } from "@/server/customer";
import { getDatabase } from "@/server/db";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  try {
    const customer = await customerFromHeaders(request.headers);
    if (!customer) return privateJson({ code: "UNAUTHORIZED" }, 401);
    const input = await readSmallJson(request, 1024);
    if (typeof input?.id !== "string" || !input.id || input.id.length > 128 || input.id.includes("\0")
        || input.id === customer.sessionId) {
      return privateJson({ code: "INVALID_INPUT" }, 400);
    }
    const result = await getDatabase().query(`
      DELETE FROM public.session
      WHERE "userId"=$1 AND id=$2 AND id<>$3 AND "expiresAt">now()
    `, [customer.id, input.id, customer.sessionId]);
    return result.rowCount ? privateJson({ ok: true }) : privateJson({ code: "NOT_FOUND" }, 404);
  } catch {
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}
