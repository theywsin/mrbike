import { readSmallJson } from "@/server/auth/http";
import { adminMutation } from "@/server/admin/access";
import { saveProduct, saveTaxonomy, saveVariant } from "@/server/admin/catalog";
import { changeOrder } from "@/server/admin/orders";
import { invalid } from "@/server/admin/fields";

const operations = new Map([
  ["taxonomy", saveTaxonomy], ["product", saveProduct], ["variant", saveVariant], ["order", changeOrder],
]);

export async function POST(request) {
  return adminMutation(request, async (actor) => {
    const input = await readSmallJson(request, 16384);
    const run = operations.get(input?.entity);
    if (!run) invalid();
    return run(actor, input);
  });
}
