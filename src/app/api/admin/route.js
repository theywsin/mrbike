import { reviewReturn } from "@/server/returns";
import { saveFeaturedProduct } from "@/server/admin/featured";
import { saveCampaign } from "@/server/admin/campaigns";
import { saveCoupon } from "@/server/admin/coupons";
import { readSmallJson } from "@/server/auth/http";
import { adminMutation } from "@/server/admin/access";
import { saveProduct, saveTaxonomy, saveVariant } from "@/server/admin/catalog";
import { changeOrder } from "@/server/admin/orders";
import { moderateFeedback } from "@/server/feedback";
import { invalid } from "@/server/admin/fields";

const operations = new Map([
  ["taxonomy", saveTaxonomy], ["product", saveProduct], ["variant", saveVariant], ["order", changeOrder], ["feedback", moderateFeedback], ["coupon", saveCoupon], ["campaign", saveCampaign], ["featured_product", saveFeaturedProduct], ["return_request", reviewReturn],
]);

export async function POST(request) {
  return adminMutation(request, async (actor) => {
    const input = await readSmallJson(request, 32768);
    const run = operations.get(input?.entity);
    if (!run) invalid();
    return run(actor, input);
  });
}
