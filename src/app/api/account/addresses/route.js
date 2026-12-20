import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerAddresses, customerFromHeaders, isUuid, parseAddress } from "@/server/customer";
import { getDatabase } from "@/server/db";

export async function GET(request) {
  const user = await customerFromHeaders(request.headers);
  if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
  return privateJson({ addresses: await customerAddresses(user.id) });
}

async function mutate(request, operation) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const user = await customerFromHeaders(request.headers);
  if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
  const input = await readSmallJson(request);
  if (!input || (operation !== "create" && !isUuid(input.id))) {
    return privateJson({ code: "INVALID_INPUT" }, 400);
  }

  const db = getDatabase();
  if (operation === "delete") {
    const result = await db.query("DELETE FROM commerce.addresses WHERE user_id = $1 AND id = $2", [user.id, input.id]);
    return result.rowCount ? privateJson({ ok: true }) : privateJson({ code: "NOT_FOUND" }, 404);
  }

  const fields = parseAddress(input);
  if (!fields) return privateJson({ code: "INVALID_INPUT" }, 400);
  if (operation === "create") {
    const { rows: [address] } = await db.query(`
      INSERT INTO commerce.addresses (user_id, recipient, phone, province, city, postal_code, street_address)
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
    `, [user.id, ...fields]);
    return privateJson({ id: address.id }, 201);
  }
  const result = await db.query(`
    UPDATE commerce.addresses SET recipient = $2, phone = $3, province = $4, city = $5, postal_code = $6, street_address = $7
    WHERE user_id = $1 AND id = $8
  `, [user.id, ...fields, input.id]);
  return result.rowCount ? privateJson({ ok: true }) : privateJson({ code: "NOT_FOUND" }, 404);
}

async function change(request, operation) {
  try {
    return await mutate(request, operation);
  } catch {
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}

export const POST = (request) => change(request, "create");
export const PATCH = (request) => change(request, "update");
export const DELETE = (request) => change(request, "delete");
