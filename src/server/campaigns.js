import "server-only";
import { getDatabase } from "@/server/db";

export async function homeCampaigns() {
  const { rows } = await getDatabase().query(`
    SELECT id, title, description, href, action_label, image_key,
      ceil(extract(epoch FROM ends_at - now()) * 1000)::double precision AS remaining_ms
    FROM commerce.home_campaigns
    WHERE active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
    ORDER BY position, id LIMIT 6
  `);
  return rows;
}
