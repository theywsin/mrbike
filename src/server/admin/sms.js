import "server-only";
import { getDatabase } from "@/server/db";
import { audit } from "./access";
import { integer, invalid, text, uuid } from "./fields";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { dispatchSms, limoMarketingConfigured, encryptSmsToken, smsId, smsKinds } from "@/server/commerce/sms-outbox.mjs";

export async function saveSmsSettings(actor, input) {
  const replacement = text(input.token, 500, true);
  let cipher = null;
  if (replacement) {
    try { cipher = encryptSmsToken(replacement); } catch { invalid(); }
  }
  const templates = Object.fromEntries(Object.keys(smsKinds).map((kind) => {
    const enabled = input[kind + "_enabled"] === "on";
    const raw = text(input[kind + "_pattern"], 12, true);
    const pattern = raw ? Number(integer(raw, 2147483647n)) : null;
    if (enabled && !pattern && !(kind === "marketing" && limoMarketingConfigured())) invalid();
    return [kind, { enabled, pattern, provider: input[kind + "_provider"] === "limo" ? "limo" : "melipayamak" }];
  }));
  return inTransaction(getDatabase(), async (client) => {
    await client.query("UPDATE commerce.sms_settings SET templates=$2,token_cipher=coalesce($3,token_cipher) WHERE id=$1", [smsId, templates, cipher]);
    await audit(client, actor, "sms_settings", smsId, "save", { replacedToken: Boolean(cipher) });
    return { id: smsId };
  });
}

export function recordSmsDelivery(actor, input) {
  const id = uuid(input.id);
  const status = input.delivery;
  if (!["delivered", "undelivered"].includes(status)) invalid();
  return inTransaction(getDatabase(), async (client) => {
    const result = await client.query(`UPDATE commerce.sms_outbox SET delivery_status=$2,updated_at=now()
      WHERE id=$1 AND status='accepted' AND provider_ref IS NOT NULL AND delivery_status IS DISTINCT FROM $2`, [id,status]);
    if (result.rowCount) await audit(client, actor, "sms", id, "record_delivery", { status });
    return { id };
  });
}

export async function dispatchSmsJob(actor, input) {
  const id = uuid(input.id);
  const result = await dispatchSms(getDatabase(), id);
  if (result === "unconfigured") invalid();
  await audit(getDatabase(), actor, "sms", id, "dispatch", { result });
  return { id, result };
}

export async function enqueueReminder(actor, input) {
  const id = uuid(input.id);
  return inTransaction(getDatabase(), async (client) => {
    const result = await client.query(`
      INSERT INTO commerce.sms_outbox(event_key,kind,user_id,phone,arguments)
      SELECT 'reminder:' || c.id || ':' || extract(epoch FROM c.last_activity_at),
        'reminder',u.id,u."phoneNumber",jsonb_build_array(u.name)
      FROM commerce.carts c JOIN public."user" u ON u.id=c.user_id
      JOIN commerce.sms_preferences p ON p.user_id=u.id AND p.reminders
      CROSS JOIN commerce.sms_settings s
      WHERE c.id=$1 AND c.last_activity_at < now() - interval '24 hours' AND u."phoneNumberVerified"
        AND u."phoneNumber" ~ '^[+]989[0-9]{9}$' AND s.templates -> 'reminder' ->> 'enabled'='true'
        AND EXISTS(SELECT 1 FROM commerce.cart_items ci WHERE ci.cart_id=c.id)
      ON CONFLICT(event_key) DO NOTHING RETURNING id
    `, [id]);
    if (result.rowCount) await audit(client, actor, "cart", id, "queue_sms_reminder", {});
    return { id, created: result.rowCount };
  });
}

export async function enqueueMarketing(actor, input) {
  const id = uuid(input.id);
  const message = text(input.message, 250);
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [enabled] } = await client.query("SELECT templates -> 'marketing' ->> 'enabled' AS enabled FROM commerce.sms_settings");
    if (enabled.enabled !== "true") invalid();
    const audience = input.audience ?? "customers";
    if (!["newsletter", "customers"].includes(audience)) invalid();
    const result = await client.query(audience === "newsletter" ? `
      INSERT INTO commerce.sms_outbox(event_key,kind,phone,arguments)
      SELECT 'newsletter:' || $1::text || ':' || id,'marketing',phone,jsonb_build_array($2::text)
      FROM commerce.newsletter_recipients
      ON CONFLICT(event_key) DO NOTHING
    ` : `
      INSERT INTO commerce.sms_outbox(event_key,kind,user_id,phone,arguments)
      SELECT $1::text || ':' || u.id,'marketing',u.id,u."phoneNumber",jsonb_build_array($2::text)
      FROM commerce.sms_preferences p JOIN public."user" u ON u.id=p.user_id
      WHERE p.marketing AND u."phoneNumberVerified" AND u."phoneNumber" ~ '^[+]989[0-9]{9}$'
      ON CONFLICT(event_key) DO NOTHING
    `, [id, message]);
    await audit(client, actor, "sms_campaign", id, "queue", { audience, count: result.rowCount });
    return { id, created: result.rowCount };
  });
}

export async function updateSmsLead(actor, input) {
  const id = uuid(input.id);
  const { status } = input;
  if (!["confirmed", "unsubscribed"].includes(status)) invalid();
  return inTransaction(getDatabase(), async (client) => {
    const result = await client.query(`
      UPDATE commerce.sms_leads SET status=$2
      WHERE id=$1 AND (status='pending' OR (status='confirmed' AND $2='unsubscribed'))
    `, [id, status]);
    if (!result.rowCount) invalid();
    await audit(client, actor, "sms_lead", id, "update", { status });
    return { id };
  });
}
