import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const mime = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

export async function GET(_request, { params }) {
  const { key } = await params;
  if (!/^[0-9a-f]{64}\.(png|jpg|webp)$/.test(key)) return new Response(null, { status: 404 });
  try {
    const file = await readFile(/* turbopackIgnore: true */ resolve(process.env.CATALOG_MEDIA_DIR ?? ".data/catalog-media", key));
    return new Response(file, { headers: {
      "Content-Type": mime[key.split(".").at(-1)],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    if (error.code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
