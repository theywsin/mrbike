import assert from "node:assert/strict";
import { test } from "node:test";
import { dispatchSms } from "../src/server/commerce/sms-outbox.mjs";

test("LimoSMS sends marketing only with consent and records the provider reference", async () => {
  process.env.SMS_DELIVERY_ENABLED = "1";
  process.env.LIMOSMS_API_KEY = "test-key";
  process.env.LIMOSMS_SENDER = "10001234";
  let eventKey = "campaign:user";
  let eligible = true;
  let consent = true;
  let calls = 0;
  let status;
  const pool = {
    async query(sql, params) {
      if (sql.includes("SELECT templates")) return { rows: [{ templates: { marketing: { enabled: true } } }] };
      if (sql.includes("RETURNING o.*")) return { rows: [{ id: "job", event_key: eventKey, phone: "+989121234567", kind: "marketing", arguments: ["پیام آزمون"] }] };
      if (sql.includes("newsletter_recipients")) return { rowCount: eligible ? 1 : 0 };
      if (sql.includes("sms_preferences")) return { rows: [{ phone: "+989121234567", marketing: consent }] };
      if (sql.includes("provider_ref=$3")) status = params.slice(1);
      return { rows: [] };
    },
  };
  const send = async (url, options) => {
    calls++;
    assert.equal(url, "https://api.limosms.com/api/sendsms");
    assert.equal(options.headers.ApiKey, "test-key");
    assert.deepEqual(JSON.parse(options.body), { Message: "پیام آزمون", SenderNumber: "10001234", MobileNumber: ["09121234567"] });
    return Response.json({ Success: true, MessageId: ["123"] });
  };
  assert.equal(await dispatchSms(pool, null, send), "accepted");
  assert.deepEqual(status, ["accepted", "123"]);
  consent = false;
  assert.equal(await dispatchSms(pool, null, send), "cancelled");
  assert.equal(calls, 1);
  eventKey = "newsletter:campaign:lead";
  assert.equal(await dispatchSms(pool, null, send), "accepted");
  eligible = false;
  assert.equal(await dispatchSms(pool, null, send), "cancelled");
  assert.equal(calls, 2);
});

test("LimoSMS submits approved patterns and accepts success without a tracking ID", async () => {
  process.env.SMS_DELIVERY_ENABLED = "1";
  process.env.LIMOSMS_API_KEY = "test-key";
  let stored;
  const pool = {
    async query(sql, params) {
      if (sql.includes("SELECT templates")) return { rows: [{ templates: { order: { enabled: true, provider: "limo", pattern: 12 } } }] };
      if (sql.includes("RETURNING o.*")) return { rows: [{ id: "job", phone: "+989121234567", kind: "order", arguments: ["سفارش", 42] }] };
      if (sql.includes("sms_preferences")) return { rows: [{ phone: "+989121234567" }] };
      if (sql.includes("provider_ref=$3")) stored = params.slice(1);
      return { rows: [] };
    },
  };
  assert.equal(await dispatchSms(pool, null, async (url, options) => {
    assert.equal(url, "https://api.limosms.com/api/sendpatternmessage");
    assert.equal(options.headers.ApiKey, "test-key");
    assert.deepEqual(JSON.parse(options.body), { OtpId: 12, ReplaceToken: ["سفارش", "42"], MobileNumber: "09121234567", Send: true });
    return Response.json({ Success: true, TotalAmount: 100 });
  }), "accepted");
  assert.deepEqual(stored, ["accepted", null]);
});
