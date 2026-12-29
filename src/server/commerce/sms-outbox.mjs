import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const smsId = "00000000-0000-4000-8000-000000000003";
export const smsKinds = {
  order: "ثبت سفارش", payment: "تأیید پرداخت", stage: "تغییر وضعیت", tracking: "کد رهگیری",
  reminder: "یادآوری سبد", marketing: "اطلاع‌رسانی تبلیغاتی", restock: "موجود شدن محصول",
};

function cipherKey() {
  const value = process.env.SMS_CONFIG_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("SMS_CONFIG_KEY");
  return Buffer.from(value, "hex");
}

export function encryptSmsToken(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

function decryptSmsToken(encoded) {
  const [iv, tag, data] = encoded.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", cipherKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export async function smsSettings(client) {
  const { rows: [settings] } = await client.query("SELECT templates,token_cipher FROM commerce.sms_settings WHERE id=$1", [smsId]);
  return settings;
}

export async function enqueueOrderSms(client, orderId, kind, event, args) {
  await client.query(`
    INSERT INTO commerce.sms_outbox(event_key,kind,user_id,phone,arguments)
    SELECT $2,$3,o.user_id,u."phoneNumber",$4::jsonb
    FROM commerce.orders o JOIN public."user" u ON o.user_id=u.id
    CROSS JOIN commerce.sms_settings s
    WHERE o.id=$1 AND u."phoneNumberVerified" AND u."phoneNumber" ~ '^[+]989[0-9]{9}$'
      AND s.templates -> $3::text ->> 'enabled'='true'
    ON CONFLICT(event_key) DO NOTHING
  `, [orderId, orderId + ":" + event, kind, JSON.stringify(args)]);
}

export const limoMarketingConfigured = () => Boolean(process.env.LIMOSMS_API_KEY && /^\+?\d{4,20}$/.test(process.env.LIMOSMS_SENDER ?? ""));

export async function dispatchSms(pool, id = null, transport = fetch) {
  if (process.env.SMS_DELIVERY_ENABLED !== "1") return "unconfigured";
  const settings = await smsSettings(pool);
  const token = settings.token_cipher ? decryptSmsToken(settings.token_cipher) : process.env.MELIPAYAMAK_API_TOKEN;
  const limo = limoMarketingConfigured();
  const limoPatterns = Boolean(process.env.LIMOSMS_API_KEY);
  if (!token && !limoPatterns) return "unconfigured";
  await pool.query(`
    UPDATE commerce.sms_outbox SET status='review',updated_at=now()
    WHERE status='sending' AND updated_at < now() - interval '5 minutes'
  `);
  const { rows: [job] } = await pool.query(`
    WITH next AS (
      SELECT o.id FROM commerce.sms_outbox o
      WHERE o.status='queued' AND ($1::uuid IS NULL OR o.id=$1)
        AND CASE
          WHEN o.kind='marketing' AND $2::boolean THEN true
          WHEN $4::jsonb -> o.kind ->> 'provider' = 'limo' THEN $5::boolean
          ELSE $3::boolean
        END
      ORDER BY o.created_at,o.id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE commerce.sms_outbox o SET status='sending',updated_at=now()
    FROM next WHERE o.id=next.id RETURNING o.*
  `, [id, limo, Boolean(token), JSON.stringify(settings.templates), limoPatterns]);
  if (!job) return "empty";
  const template = settings.templates[job.kind];
  const { rows: [user] } = await pool.query(`
    SELECT u."phoneNumber" AS phone,p.reminders,p.marketing
    FROM public."user" u LEFT JOIN commerce.sms_preferences p ON p.user_id=u.id
    WHERE u.id=$1 AND u."phoneNumberVerified"
  `, [job.user_id]);
  let permitted = Boolean(user?.phone === job.phone && (job.kind !== "reminder" || user.reminders)
    && (job.kind !== "marketing" || user.marketing));
  if (job.kind === "marketing" && job.event_key?.startsWith("newsletter:")) {
    const { rowCount } = await pool.query(
      "SELECT 1 FROM commerce.newsletter_recipients WHERE phone=$1 AND id::text=split_part($2, ':', 3)",
      [job.phone, job.event_key],
    );
    permitted = rowCount === 1;
  }
  if (permitted && job.kind === "reminder") {
    const { rowCount } = await pool.query(`
      SELECT 1 FROM commerce.carts c WHERE c.user_id=$1
        AND 'reminder:' || c.id || ':' || extract(epoch FROM c.last_activity_at) = $2
        AND EXISTS(SELECT 1 FROM commerce.cart_items ci WHERE ci.cart_id=c.id)
    `, [job.user_id, job.event_key]);
    permitted = Boolean(rowCount);
  }
  if (permitted && job.kind === "restock") {
    const { rowCount } = await pool.query(`
      SELECT 1 FROM commerce.restock_subscriptions r JOIN commerce.variants v ON v.id=r.variant_id AND v.active AND NOT v.preorder
      JOIN commerce.products p ON p.id=v.product_id AND p.active JOIN commerce.inventory i ON i.variant_id=v.id AND i.on_hand>i.reserved
      WHERE r.user_id=$1 AND 'restock:' || r.id=$2
    `, [job.user_id,job.event_key]);
    permitted = Boolean(rowCount);
  }
  if (!template?.enabled || !permitted) {
    await pool.query("UPDATE commerce.sms_outbox SET status='cancelled',updated_at=now() WHERE id=$1", [job.id]);
    return "cancelled";
  }
  let reference = null;
  let accepted = false;
  try {
    if (job.kind === "marketing" && limo) {
      const response = await transport("https://api.limosms.com/api/sendsms", {
        method: "POST", headers: { "Content-Type": "application/json", ApiKey: process.env.LIMOSMS_API_KEY },
        body: JSON.stringify({ Message: job.arguments[0], SenderNumber: process.env.LIMOSMS_SENDER, MobileNumber: ["0" + job.phone.slice(3)] }),
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000),
      });
      const result = await response.json();
      const id = result?.MessageId?.[0];
      if (response.ok && result.Success === true && /^[1-9]\d{0,30}$/.test(String(id))) reference = String(id);
    } else if (template.provider === "limo") {
      const response = await transport("https://api.limosms.com/api/sendpatternmessage", {
        method: "POST", headers: { "Content-Type": "application/json", ApiKey: process.env.LIMOSMS_API_KEY },
        body: JSON.stringify({
          OtpId: template.pattern, ReplaceToken: job.arguments.map(String), MobileNumber: "0" + job.phone.slice(3), Send: true,
        }),
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000),
      });
      const result = await response.json();
      accepted = response.ok && result?.Success === true;
    } else {
      const response = await transport("https://console.melipayamak.com/api/send/shared/" + encodeURIComponent(token), {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ bodyId: template.pattern, to: "0" + job.phone.slice(3), args: job.arguments }),
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000),
      });
      const data = await response.json();
      if (response.ok && /^[1-9]\d{0,30}$/.test(String(data?.recId))) reference = String(data.recId);
    }
  } catch {
    // When the provider outcome is uncertain, an automatic retry could send the message twice.
  }
  const status = accepted || reference ? "accepted" : "review";
  await pool.query("UPDATE commerce.sms_outbox SET status=$2,provider_ref=$3,updated_at=now() WHERE id=$1", [job.id, status, reference]);
  return status;
}
