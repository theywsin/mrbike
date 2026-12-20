import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "@/server/auth";
import { getDatabase } from "@/server/db";

async function adminAccount(requestHeaders) {
  if (!requestHeaders.get("cookie")) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  if (!session) return null;
  const { rows } = await getDatabase().query(
    "SELECT role FROM commerce.customer_roles WHERE user_id = $1", [session.user.id],
  );
  return { id: session.user.id, role: rows[0]?.role ?? "customer" };
}
import { isSameOrigin, privateJson } from "@/server/auth/http";
import { CommerceError } from "@/server/commerce/cart";
import { cache } from "react";

export const requireAdmin = cache(async function requireAdmin() {
  const account = await adminAccount(await headers());
  if (!account) redirect("/admin-login");
  if (account.role !== "admin") notFound();
  return account;
});

export async function adminMutation(request, run) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const admin = await adminAccount(request.headers);
  if (!admin) return privateJson({ code: "UNAUTHORIZED" }, 401);
  if (admin.role !== "admin") return privateJson({ code: "FORBIDDEN" }, 403);

  try {
    return privateJson({ ok: true, ...(await run(admin.id)) });
  } catch (error) {
    if (error instanceof CommerceError) return privateJson({ code: error.message }, error.status);
    if (error.code === "23505") return privateJson({ code: "DUPLICATE" }, 409);
    if (["23503", "23514"].includes(error.code)) return privateJson({ code: "INVALID_INPUT" }, 400);
    console.error("Admin operation unavailable", error?.code ?? "unknown");
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}

export function audit(client, actor, entity, id, action, changes) {
  return client.query(`
    INSERT INTO commerce.admin_audit (actor_id, entity, entity_id, action, changes)
    VALUES ($1, $2, $3, $4, $5)
  `, [actor, entity, id, action, changes]);
}
