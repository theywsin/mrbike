import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders } from "@/server/customer";
import { getDatabase } from "@/server/db";

export async function PATCH(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const user = await customerFromHeaders(request.headers);
  if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
  const input = await readSmallJson(request, 512);
  if (typeof input?.reminders !== "boolean" || typeof input.marketing !== "boolean") return privateJson({ code: "INVALID_INPUT" }, 400);
  await getDatabase().query(`
    INSERT INTO commerce.sms_preferences(user_id,reminders,marketing) VALUES ($1,$2,$3)
    ON CONFLICT(user_id) DO UPDATE SET reminders=excluded.reminders,marketing=excluded.marketing,updated_at=now()
  `, [user.id, input.reminders, input.marketing]);
  return privateJson({ ok: true });
}
