import "server-only";
import { NextResponse } from "next/server";
import { privateJson } from "@/server/auth/http";
import { CommerceError, setGuestCart } from "./cart";

export function commerceResponse(value) {
  const { cookie, ...body } = value;
  const response = NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  if (cookie !== undefined) setGuestCart(response, cookie);
  return response;
}

export function commerceFailure(error) {
  if (error instanceof CommerceError) return privateJson({ code: error.message }, error.status);
  console.error("Commerce operation unavailable", error?.code ?? "unknown");
  return privateJson({ code: "UNAVAILABLE" }, 503);
}
