import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { createServer as createSocket } from "node:net";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { Client } from "pg";

const run = promisify(execFile);

async function availablePort() {
  const socket = createSocket();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

test("OTP and ownership through Next.js, Better Auth and PostgreSQL", { timeout: 90000 }, async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  const admin = new Client({ connectionString: url.href });
  const name = `mrbike_account_test_${randomUUID().replaceAll("-", "")}`;
  const messages = new Map();
  let db, server, created = false;
  const mockSms = createServer(async (req, res) => {
    let payload = "";
    for await (const chunk of req) payload += chunk;
    const { to, args, bodyId } = JSON.parse(payload);
    if (to === "09121110099" || bodyId !== 91 || !/^09\d{9}$/.test(to) || !/^\d{6}$/.test(args?.[0])) {
      res.writeHead(400, { "Content-Type": "application/json" }).end('{"status":"rejected"}');
      return;
    }
    messages.set(to, args[0]);
    res.writeHead(200, { "Content-Type": "application/json" }).end('{"recId":123456789}');
  });
  t.after(async () => {
    if (server && server.exitCode === null) {
      server.kill("SIGTERM");
      await once(server, "exit");
    }
    if (mockSms.listening) await new Promise((resolve) => mockSms.close(resolve));
    try {
      if (db) await db.end();
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
    }
  });

  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  url.pathname = `/${name}`;
  db = new Client({ connectionString: url.href });
  await db.connect();
  await run(process.execPath, ["scripts/migrate.mjs"], { env: { ...process.env, DATABASE_URL: url.href } });

  mockSms.listen(0, "127.0.0.1");
  await once(mockSms, "listening");
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  const secret = randomBytes(32).toString("base64url");
  const preload = pathToFileURL(resolve("tests/support/melipayamak-transport.mjs"));
  server = spawn(process.execPath, ["--import", preload.href, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env: { ...process.env, DATABASE_URL: url.href, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: secret,
      AUTH_TRUST_PROXY: "1", MELIPAYAMAK_API_TOKEN: "integration-test-token", MELIPAYAMAK_PATTERN_ID: "91",
      MOCK_SMS_URL: `http://127.0.0.1:${mockSms.address().port}/`, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverOutput = "";
  server.stdout.on("data", (chunk) => { serverOutput += chunk; });
  server.stderr.on("data", (chunk) => { serverOutput += chunk; });
  let ready = false;
  for (let retry = 0; retry < 80 && !ready && server.exitCode === null; retry++) {
    try { ready = (await fetch(origin + "/api/health")).ok; } catch { await sleep(250); }
  }
  assert.ok(ready, serverOutput);

  async function request(path, { method = "GET", data, cookie, ip = "192.0.2.10", sameOrigin = true } = {}) {
    const headers = { origin: sameOrigin ? origin : "https://example.invalid", "x-real-ip": ip };
    if (cookie) headers.cookie = cookie;
    if (data) headers["Content-Type"] = "application/json";
    return fetch(origin + path, { method, headers, body: data ? JSON.stringify(data) : undefined, redirect: "manual" });
  }
  const auth = (path, data, options) => request(`/api/auth/${path}`, { method: "POST", data, ...options });
  const send = (phoneNumber, options) => auth("phone-number/send-otp", { phoneNumber }, options);
  const verify = (phoneNumber, code, options) => auth("phone-number/verify", { phoneNumber, code }, options);
  const sessionCookie = (response) => response.headers.getSetCookie().find((part) => part.startsWith("better-auth.session_token="));
  const ownerNumber = "09121110001";
  const otherNumber = "09121110002";
  const expiredNumber = "09121110003";
  const blockedNumber = "09121110004";

  assert.equal((await request("/account")).headers.get("location"), "/login");
  assert.equal((await request("/api/account/addresses")).status, 401);
  assert.equal((await send(ownerNumber, { sameOrigin: false })).status, 403);
  assert.equal((await auth("sign-up/email", {}, {})).status, 404);
  assert.equal((await send("not a phone")).status, 400);
  const concurrentSends = await Promise.all([send("۰۹۱۲۱۱۱۰۰۰۱"), send("+989121110001")]);
  assert.deepEqual(concurrentSends.map((response) => response.status).sort(), [200, 429]);
  const cooldown = await send("+989121110001");
  assert.equal(cooldown.status, 429);
  assert.ok(Number(cooldown.headers.get("Retry-After")) >= 1);
  const ownerOtp = messages.get(ownerNumber);
  assert.match(ownerOtp, /^\d{6}$/);
  const wrong = ownerOtp === "000000" ? "999999" : "000000";
  assert.equal((await verify(ownerNumber, wrong)).status, 400);

  const concurrent = await Promise.all([verify(ownerNumber, ownerOtp), verify(ownerNumber, ownerOtp)]);
  const successful = concurrent.filter((response) => response.ok);
  assert.equal(successful.length, 1);
  const cookie = sessionCookie(successful[0]);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.deepEqual(await successful[0].json(), { ok: true });
  const owner = cookie.split(";")[0];
  assert.equal((await verify(ownerNumber, ownerOtp)).status, 400);
  assert.equal((await request("/account", { cookie: owner })).status, 200);

  assert.equal((await send(expiredNumber)).status, 200);
  await db.query('UPDATE public.verification SET "expiresAt" = now() - interval \'1 minute\' WHERE identifier = $1',
    ["phone-number-otp-+989121110003"]);
  const expired = await verify(expiredNumber, messages.get(expiredNumber));
  assert.equal(expired.status, 400);
  assert.equal(sessionCookie(expired), undefined);

  assert.equal((await send(blockedNumber)).status, 200);
  const blockedOtp = messages.get(blockedNumber);
  for (let attempt = 0; attempt < 3; attempt++) {
    assert.equal((await verify(blockedNumber, blockedOtp === "000000" ? "999999" : "000000")).status, 400);
  }
  assert.equal((await verify(blockedNumber, blockedOtp)).status, 403);
  assert.equal((await send("09121110099")).status, 503);

  const ipKey = "send-ip:" + createHmac("sha256", secret).update("192.0.2.10").digest("hex");
  await db.query("UPDATE commerce.auth_limits SET hits = 20 WHERE key = $1", [ipKey]);
  assert.equal((await send(otherNumber)).status, 429);
  assert.equal((await send(otherNumber, { ip: "192.0.2.11" })).status, 200);
  const otherResult = await verify(otherNumber, messages.get(otherNumber));
  assert.ok(otherResult.ok);
  const other = sessionCookie(otherResult).split(";")[0];

  const address = { recipient: "گیرنده آزمایشی", phone: ownerNumber, province: "مازندران", city: "بابل",
    postal_code: "۱۲۳۴۵۶۷۸۹۰", street_address: "نشانی مخصوص حساب اول" };
  const path = "/api/account/addresses";
  const create = await request(path, { method: "POST", cookie: owner, data: address });
  assert.equal(create.status, 201);
  const { id } = await create.json();
  assert.equal((await request(path, { method: "PATCH", cookie: other, data: { ...address, id } })).status, 404);
  assert.equal((await request(path, { method: "DELETE", cookie: other, data: { id } })).status, 404);
  assert.deepEqual((await (await request(path, { cookie: other })).json()).addresses, []);
  assert.equal((await request(path, { method: "PATCH", cookie: owner, data: { ...address, id, city: "آمل" } })).status, 200);
  const addresses = await request("/account/addresses", { cookie: owner });
  assert.match(await addresses.text(), /آمل/);

  const { rows: [user] } = await db.query('SELECT id FROM public."user" WHERE "phoneNumber" = $1', ["+989121110001"]);
  const { rows: [order] } = await db.query(`
    INSERT INTO commerce.orders (user_id, request_key, status, shipping_address, subtotal_irr, shipping_irr, expires_at)
    VALUES ($1, 'test', 'paid', '{"city":"بابل"}', 6000000, 100000, now()) RETURNING id
  `, [user.id]);
  await db.query("INSERT INTO commerce.shipments (order_id, method, status, tracking_code) VALUES ($1, 'پست', 'shipped', 'TRACK-OWNER')", [order.id]);
  const detailLink = `href="/account/orders/${order.id}"`;
  for (const suffix of ["", "?status=paid", "?status=unknown"]) {
    const list = await request("/account/orders" + suffix, { cookie: owner });
    assert.equal(list.status, 200);
    assert.ok((await list.text()).includes(detailLink));
  }
  for (const [status, cookie] of [["pending", owner], ["paid", other]]) {
    const list = await request("/account/orders?status=" + status, { cookie });
    assert.equal(list.status, 200);
    assert.ok(!(await list.text()).includes(detailLink));
  }
  assert.match(await (await request(`/account/orders/${order.id}`, { cookie: owner })).text(), /TRACK-OWNER/);
  assert.equal((await request(`/account/orders/${order.id}`, { cookie: other })).status, 404);
  assert.equal((await request(path, { method: "DELETE", cookie: owner, data: { id } })).status, 200);
  assert.equal((await auth("sign-out", null, { cookie: owner })).status, 200);
  assert.equal((await request(path, { cookie: owner })).status, 401);
});
