import "server-only";
import { getDatabase } from "@/server/db";
import { audit } from "./access";
import { hasMedia } from "./media-library";
import { bool, integer, invalid, missing, text, uuid } from "./fields";
import { inTransaction } from "@/server/commerce/reservations.mjs";

function localTime(value) {
  const cleaned = text(value, 16, true);
  if (!cleaned) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(cleaned)) invalid();
  const clock = new Date(cleaned + "Z");
  if (!Number.isFinite(clock.valueOf()) || clock.toISOString().slice(0, 16) !== cleaned) invalid();
  return cleaned;
}

export async function saveCampaign(actor, input) {
  const id = input.id ? uuid(input.id) : null;
  if (input.action === "delete") {
    uuid(id);
    return inTransaction(getDatabase(), async (client) => {
      const result = await client.query("DELETE FROM commerce.home_campaigns WHERE id=$1", [id]);
      if (!result.rowCount) missing();
      await audit(client, actor, "campaign", id, "delete", {});
      return { id };
    });
  }
  const href = text(input.href, 500);
  // Accept store-relative links only. Encoded controls, slash and backslash are rejected as well.
  if (!/^\/(?!\/)[^\s\\]*$/u.test(href) || /%(?:0[0-9a-f]|1[0-9a-f]|2f|5c|7f)/i.test(href)) invalid();
  const startsAt = localTime(input.starts_at);
  const endsAt = localTime(input.ends_at);
  if (startsAt && endsAt && endsAt <= startsAt) invalid();
  const values = [text(input.title, 90), text(input.description, 230), href,
    text(input.action_label, 45), integer(input.position, 999n), bool(input.active), startsAt, endsAt];
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [row] } = id ? await client.query(`
      UPDATE commerce.home_campaigns SET title=$1, description=$2, href=$3, action_label=$4,
        position=$5, active=$6, starts_at=$7::timestamp AT TIME ZONE 'Asia/Tehran',
        ends_at=$8::timestamp AT TIME ZONE 'Asia/Tehran'
      WHERE id=$9 RETURNING id
    `, [...values, id]) : await client.query(`
      INSERT INTO commerce.home_campaigns (title, description, href, action_label, position, active, starts_at, ends_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7::timestamp AT TIME ZONE 'Asia/Tehran',$8::timestamp AT TIME ZONE 'Asia/Tehran')
      RETURNING id
    `, values);
    if (!row) missing();
    if (!id && input.initial_image_key) {
      if (!await hasMedia(input.initial_image_key)) invalid();
      await client.query("UPDATE commerce.home_campaigns SET image_key=$2 WHERE id=$1", [row.id, input.initial_image_key]);
    }
    await audit(client, actor, "campaign", row.id, id ? "update" : "create", {
      title: values[0], active: values[5], startsAt, endsAt,
    });
    return { id: row.id };
  });
}
