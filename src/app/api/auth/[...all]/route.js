import { adminEmail } from "@/server/auth/admin-identity.mjs";
import { getDatabase } from "@/server/db";
import { getAuth } from "@/server/auth";
import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { withOtpGate } from "@/server/auth/limits";
import { asciiDigits, normalizePhone } from "@/components/phone";

export const runtime = "nodejs";

const operations = new Map([
  ["phone-number/send-otp", "send"],
  ["phone-number/verify", "verify"],
  ["sign-in/email", "admin"],
  ["sign-out", "sign-out"],
]);

export async function POST(request, { params }) {
  const path = (await params).all.join("/");
  const operation = operations.get(path);
  if (!operation) return privateJson({ code: "NOT_FOUND" }, 404);
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);

  try {
    const auth = getAuth();
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.set("Content-Type", "application/json");
    const invoke = (body) => auth.handler(new Request(request.url, {
      method: "POST", headers, body: JSON.stringify(body),
    }));

    let response;
    if (operation === "sign-out") {
      response = await invoke({});
    } else if (operation === "admin") {
      const input = await readSmallJson(request);
      const email = adminEmail(input?.username);
      const password = input?.password;
      if (!email || typeof password !== "string" || !password || password.length > 128) {
        return privateJson({ code: "AUTH_FAILED" }, 401);
      }
      const result = await withOtpGate(operation, email, headers, async () => {
        const { rowCount } = await getDatabase().query(`
          SELECT 1 FROM public."user" u JOIN commerce.customer_roles r ON r.user_id = u.id
          WHERE u.email = $1 AND r.role = 'admin'
        `, [email]);
        const attempt = await invoke({ email: rowCount ? email : "unavailable@blocked.invalid", password });
        if (attempt.status >= 500) return attempt;
        return rowCount && attempt.ok ? attempt : privateJson({ code: "AUTH_FAILED" }, 401);
      });
      if (result.retryAfter) return privateJson({ code: "RATE_LIMIT" }, 429, { "Retry-After": String(result.retryAfter) });
      response = result.response;
    } else {
      const input = await readSmallJson(request);
      const phoneNumber = normalizePhone(input?.phoneNumber);
      const code = asciiDigits(input?.code).trim();
      if (!phoneNumber || (operation === "verify" && !/^\d{6}$/.test(code))) {
        return privateJson({ code: "INVALID_INPUT" }, 400);
      }
      const result = await withOtpGate(operation, phoneNumber, headers,
        () => invoke(operation === "send" ? { phoneNumber } : { phoneNumber, code }));
      if (result.retryAfter) return privateJson({ code: "RATE_LIMIT" }, 429, { "Retry-After": String(result.retryAfter) });
      response = result.response;
    }

    if (!response.ok) {
      const failure = await response.json().catch(() => ({}));
      return privateJson({
        code: response.status >= 500 ? "UNAVAILABLE" : failure.code ?? "AUTH_FAILED",
      }, response.status);
    }
    const result = privateJson({ ok: true });
    for (const cookie of response.headers.getSetCookie()) result.headers.append("Set-Cookie", cookie);
    return result;
  } catch {
    console.error("Authentication operation unavailable");
    return privateJson({ code: "UNAVAILABLE" }, 503);
  }
}
