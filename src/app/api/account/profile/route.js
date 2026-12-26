import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders } from "@/server/customer";
import { getDatabase } from "@/server/db";

export async function PATCH(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);

  try {
    const user = await customerFromHeaders(request.headers);
    if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
    const input = await readSmallJson(request, 2048);
    const name = typeof input?.name === "string" ? input.name.trim().normalize("NFC") : "";
    if (!name || name.length > 100 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) {
      return privateJson({ code: "INVALID_NAME" }, 400);
    }

    const result = await getDatabase().query(`
      UPDATE public."user" SET name=$2, "updatedAt"=now()
      WHERE id=$1 AND "phoneNumberVerified" IS TRUE
    `, [user.id, name]);
    if (!result.rowCount) return privateJson({ code: "UNAUTHORIZED" }, 401);
    return privateJson({ name });
  } catch {
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}
