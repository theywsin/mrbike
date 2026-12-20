import { getDatabase } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };

  try {
    await getDatabase().query("SELECT 1");
    return Response.json({ status: "ok", database: "up" }, { headers });
  } catch {
    return Response.json(
      { status: "unavailable", database: "down" },
      { status: 503, headers },
    );
  }
}
