import "server-only";
import { readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";

export const mediaKey = /^[0-9a-f]{64}\.(png|jpg|webp)$/;
export function mediaDirectory() {
  return resolve(/* turbopackIgnore: true */ process.env.CATALOG_MEDIA_DIR ?? ".data/catalog-media");
}

export async function hasMedia(key) {
  if (typeof key !== "string" || !mediaKey.test(key)) return false;
  const file = await stat(/* turbopackIgnore: true */ resolve(mediaDirectory(), key)).catch(() => null);
  return Boolean(file?.isFile());
}

export async function mediaLibrary() {
  const directory = mediaDirectory();
  try {
    const files = await readdir(/* turbopackIgnore: true */ directory, { withFileTypes: true });
    const keys = files.filter((entry) => entry.isFile() && mediaKey.test(entry.name)).map((entry) => entry.name);
    const entries = await Promise.all(keys.map(async (key) => {
      const file = await stat(/* turbopackIgnore: true */ resolve(directory, key)).catch(() => null);
      return file ? { key, modified: file.mtimeMs } : null;
    }));
    return entries.filter(Boolean).sort((a, b) => b.modified - a.modified).slice(0, 60).map(({ key }) => key);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
