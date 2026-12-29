import { reviewReturn } from "@/server/returns";
import { saveFeaturedProduct } from "@/server/admin/featured";
import { saveCampaign } from "@/server/admin/campaigns";
import { saveCoupon } from "@/server/admin/coupons";
import { readSmallJson } from "@/server/auth/http";
import { adminMutation } from "@/server/admin/access";
import { saveGallery, saveProduct, saveTaxonomy, saveVariant } from "@/server/admin/catalog";
import { changeOrder } from "@/server/admin/orders";
import { moderateFeedback } from "@/server/feedback";
import { invalid } from "@/server/admin/fields";
import { saveBlogArticle } from "@/server/blog";
import { saveStoreContent } from "@/server/store-content";
import { savePageMetadata } from "@/server/page-metadata";
import { bulkVariants, generateVariations, publishProducts } from "@/server/admin/catalog-bulk";

import { saveOperations } from "@/server/admin/operations";

import { updateSmsLead, dispatchSmsJob, enqueueMarketing, enqueueReminder, saveSmsSettings, recordSmsDelivery } from "@/server/admin/sms";

import { saveRideSettings, saveRideRecord } from "@/server/admin/ride";

const operations = new Map([
  ["ride_settings", saveRideSettings], ["ride_record", saveRideRecord],
  ["sms_lead", updateSmsLead], ["sms_settings", saveSmsSettings], ["sms_delivery", recordSmsDelivery], ["sms_dispatch", dispatchSmsJob], ["sms_marketing", enqueueMarketing], ["sms_reminder", enqueueReminder],
  ["operations", saveOperations],
  ["blog_article", saveBlogArticle], ["store_content", saveStoreContent], ["page_metadata", savePageMetadata],
  ["product_bulk", publishProducts], ["variant_bulk", bulkVariants], ["variant_generate", generateVariations],
  ["gallery", saveGallery], ["taxonomy", saveTaxonomy], ["product", saveProduct], ["variant", saveVariant], ["order", changeOrder], ["feedback", moderateFeedback], ["coupon", saveCoupon], ["campaign", saveCampaign], ["featured_product", saveFeaturedProduct], ["return_request", reviewReturn],
]);

export async function POST(request) {
  return adminMutation(request, async (actor) => {
    const input = await readSmallJson(request, 65536);
    const run = operations.get(input?.entity);
    if (!run) invalid();
    return run(actor, input);
  });
}
