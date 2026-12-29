import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { createServer as createSocket } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { Client } from "pg";
import { createRide } from "../src/ride/engine.mjs";

const run = promisify(execFile);

test("checkout, last-unit concurrency and payment reconciliation through PostgreSQL", { timeout: 90000 }, async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  const admin = new Client({ connectionString: url.href });
  const name = `mrbike_checkout_test_${randomUUID().replaceAll("-", "")}`;
  const workspace = await mkdtemp(join(tmpdir(), "mrbike-checkout-"));
  const messages = new Map();
  let db, server, created = false;
  const mockSms = createServer(async (req, res) => {
    let payload = "";
    for await (const chunk of req) payload += chunk;
    const { to, args } = JSON.parse(payload);
    messages.set(to, args[0]);
    res.writeHead(200, { "Content-Type": "application/json" }).end('{"recId":321}');
  });
  t.after(async () => {
    if (server && server.exitCode === null) {
      server.kill("SIGTERM");
      await once(server, "exit");
    }
    if (mockSms.listening) await new Promise((done) => mockSms.close(done));
    try {
      if (db) await db.end();
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
      await rm(workspace, { recursive: true, force: true });
    }
  });

  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  url.pathname = `/${name}`;
  db = new Client({ connectionString: url.href });
  await db.connect();
  const env = { ...process.env, DATABASE_URL: url.href, CATALOG_MEDIA_DIR: workspace };
  await run(process.execPath, ["scripts/migrate.mjs"], { env });
  await run(process.execPath, [
    "scripts/import-catalog.mjs", "fixtures/catalog.sample.json", "--media-dir", "public", "--apply",
  ], { env });
  await db.query("UPDATE commerce.inventory SET on_hand = 1 WHERE variant_id = (SELECT id FROM commerce.variants WHERE sku = 'SAMPLE-MTB-M')");
  const { rows } = await db.query("SELECT id, sku FROM commerce.variants");
  const variants = Object.fromEntries(rows.map(({ id, sku }) => [sku, id]));
  const bike = variants["SAMPLE-MTB-M"];
  const helmet = variants["SAMPLE-HELMET"];

  mockSms.listen(0, "127.0.0.1");
  await once(mockSms, "listening");
  const socket = createSocket();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const origin = `http://127.0.0.1:${socket.address().port}`;
  const port = socket.address().port;
  await new Promise((done) => socket.close(done));
  server = spawn(process.execPath, ["--import", pathToFileURL(resolve("tests/support/melipayamak-transport.mjs")).href,
    "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env: { ...env, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
      PAYMENT_PROVIDER: "sandbox", CHECKOUT_TAX_BPS: "1000", MELIPAYAMAK_API_TOKEN: "integration-test-token", MELIPAYAMAK_PATTERN_ID: "91",
      MOCK_SMS_URL: `http://127.0.0.1:${mockSms.address().port}/`, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (chunk) => { output += chunk; });
  server.stderr.on("data", (chunk) => { output += chunk; });
  let ready = false;
  for (let i = 0; i < 80 && !ready && server.exitCode === null; i++) {
    try { ready = (await fetch(origin + "/api/health")).ok; } catch { await sleep(250); }
  }
  assert.ok(ready, output);

  const request = (path, data, cookie) => fetch(origin + path, {
    method: data ? "POST" : "GET",
    headers: { origin, ...(data && { "Content-Type": "application/json" }), ...(cookie && { cookie }) },
    body: data ? JSON.stringify(data) : undefined, redirect: "manual",
  });
  const json = async (response, status = 200) => {
    const body = await response.json();
    assert.equal(response.status, status, JSON.stringify(body));
    return body;
  };
  const cookiePart = (response, prefix) => response.headers.getSetCookie().find((part) => part.startsWith(prefix))?.split(";")[0];
  const cart = (variantId, quantity, cookie, action = "add") => request("/api/cart", { action, variantId, quantity }, cookie);
  const checkout = (data, cookie) => request("/api/checkout", data, cookie);
  const sandbox = (authority, outcome, cookie) => request("/api/payment/sandbox", { authority, outcome }, cookie);
  const callback = (authority, query = "") => request(`/api/payment/callback?authority=${authority}${query}`);
  const stock = async (variant) => (await db.query("SELECT on_hand, reserved FROM commerce.inventory WHERE variant_id = $1", [variant])).rows[0];
  const order = async (id) => (await db.query("SELECT status FROM commerce.orders WHERE id = $1", [id])).rows[0];
  const payment = async (authority) => (await db.query("SELECT status FROM commerce.payments WHERE authority = $1", [authority])).rows[0];
  async function login(phone) {
    await json(await request("/api/auth/phone-number/send-otp", { phoneNumber: phone }));
    const response = await request("/api/auth/phone-number/verify", { phoneNumber: phone, code: messages.get(phone) });
    await json(response);
    return cookiePart(response, "better-auth.session_token=");
  }
  async function address(cookie) {
    return (await json(await request("/api/account/addresses", {
      recipient: "گیرنده آزمایشی", phone: "09121114411", province: "مازندران",
      city: "بابل", postal_code: "1234567890", street_address: "نشانی نمونه",
    }, cookie), 201)).id;
  }
  function place(quote, cookie, addressId, requestKey = randomUUID()) {
    return checkout({ action: "order", addressId, shipping: "standard", version: quote.version, requestKey }, cookie);
  }
  async function offer(cookie, addressId) {
    return json(await checkout({ action: "quote", addressId, shipping: "standard" }, cookie));
  }

  const guestResponse = await cart(bike, 1);
  const initialCart = await json(guestResponse);
  assert.equal(initialCart.lines.length, 1);
  assert.ok(initialCart.complements.some(({ slug }) => slug === "sample-helmet"));
  const guest = cookiePart(guestResponse, "mrbike_cart=");
  assert.ok(guest);
  assert.equal((await cart(bike, 1, guest)).status, 409);
  assert.equal((await checkout({ action: "quote" }, guest)).status, 401);
  const swap = (replacementId) => request("/api/cart", { action: "swap", variantId: bike, replacementId }, guest);
  assert.equal((await swap(helmet)).status, 400);
  const large = variants["SAMPLE-MTB-L"];
  assert.equal((await swap(large)).status, 409);
  assert.equal((await json(await request("/api/cart", null, guest))).lines[0].id, bike);
  await db.query("UPDATE commerce.inventory SET on_hand = 1 WHERE variant_id = $1", [large]);
  assert.equal((await json(await swap(large))).lines[0].id, large);
  assert.equal((await json(await request("/api/cart", {
    action: "swap", variantId: large, replacementId: bike,
  }, guest))).lines[0].id, bike);

  const csrf = await fetch(origin + "/api/cart", {
    method: "POST", headers: { origin: "https://example.invalid", "Content-Type": "application/json", cookie: guest },
    body: JSON.stringify({ action: "coupon", coupon: "TEST10", shipping: "pickup" }),
  });
  assert.equal(csrf.status, 403);
  await db.query("INSERT INTO commerce.coupons (code,kind,value) VALUES ('TEST10','percent',10)");
  const applyCoupon = (coupon, cookie) => request("/api/cart", { action: "coupon", coupon, shipping: "pickup" }, cookie);
  assert.equal((await applyCoupon("MISSING", guest)).status, 409);
  const discounted = await json(await applyCoupon("test10", guest));
  assert.equal(discounted.shipping, "0");
  assert.equal(BigInt(discounted.discount), BigInt(discounted.subtotal) / 10n);
  assert.equal(BigInt(discounted.total), BigInt(discounted.subtotal) - BigInt(discounted.discount) + BigInt(discounted.tax));

  const one = await login("09121114411");
  const two = await login("09121114412");
  assert.equal((await request("/checkout", null, one)).headers.get("location"), "/cart");
  assert.equal((await request("/checkout", null, one + "; " + guest)).status, 200);
  const firstAddress = await address(one);
  const secondAddress = await address(two);
  const merged = await request("/api/cart", null, `${one}; ${guest}`);
  const mergedCart = await json(merged);
  assert.equal(mergedCart.lines[0].quantity, 1);
  assert.equal(mergedCart.couponCode, "TEST10");
  const discountedQuote = await offer(one, firstAddress);
  const net = BigInt(discountedQuote.subtotal) - BigInt(discountedQuote.discount);
  assert.equal(BigInt(discountedQuote.tax), (net + 5n) / 10n);
  assert.equal(BigInt(discountedQuote.total), net + BigInt(discountedQuote.shipping) + BigInt(discountedQuote.tax));
  assert.equal(cookiePart(merged, "mrbike_cart="), "mrbike_cart=");
  assert.equal((await json(await request("/api/cart", null, guest))).lines.length, 0);
  assert.equal((await cart(bike, 1, two)).status, 200);
  assert.deepEqual(await stock(bike), { on_hand: 1, reserved: 0 });

  const stale = await offer(one, firstAddress);
  await db.query("UPDATE commerce.variants SET price_irr = price_irr - 1000 WHERE id = $1", [bike]);
  assert.equal((await json(await place(stale, one, firstAddress), 409)).code, "QUOTE_CHANGED");
  assert.deepEqual(await stock(bike), { on_hand: 1, reserved: 0 });
  assert.equal((await checkout({ action: "quote", addressId: secondAddress, shipping: "standard" }, one)).status, 404);

  await json(await applyCoupon("TEST10", two));
  const [quoteOne, quoteTwo] = await Promise.all([offer(one, firstAddress), offer(two, secondAddress)]);
  const keyOne = randomUUID(), keyTwo = randomUUID();
  const candidates = [
    { quote: quoteOne, cookie: one, address: firstAddress, key: keyOne },
    { quote: quoteTwo, cookie: two, address: secondAddress, key: keyTwo },
  ];
  const concurrent = await Promise.all(candidates.map((item) => place(item.quote, item.cookie, item.address, item.key)));
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  const index = concurrent.findIndex((r) => r.ok);
  const winner = candidates[index], loser = candidates[1 - index];
  const createdOrder = await json(concurrent[index]);
  const original = createdOrder.paymentUrl.split("/").at(-1);
  const retries = await Promise.all([place(winner.quote, winner.cookie, winner.address, winner.key),
    place(winner.quote, winner.cookie, winner.address, winner.key)]);
  for (const retry of retries) assert.equal((await json(retry)).orderId, createdOrder.orderId);
  const { rows: [invoice] } = await db.query(`
    SELECT coupon_code, total_irr, tax_irr, discount_irr FROM commerce.orders WHERE id = $1
  `, [createdOrder.orderId]);
  assert.deepEqual(invoice, { coupon_code: "TEST10", total_irr: winner.quote.total,
    tax_irr: winner.quote.tax, discount_irr: winner.quote.discount });
  assert.deepEqual(await stock(bike), { on_hand: 1, reserved: 1 });
  assert.equal((await sandbox(original, "paid", loser.cookie)).status, 404);

  assert.equal((await callback(original, "&status=paid&amount=1")).status, 303);
  assert.equal((await order(createdOrder.orderId)).status, "pending");
  assert.equal((await sandbox(original, "failed", winner.cookie)).status, 200);
  assert.equal((await callback(original)).status, 303);
  assert.equal((await payment(original)).status, "failed");
  const retry = await json(await request(`/api/orders/${createdOrder.orderId}/payment`, { action: "retry" }, winner.cookie));
  const retryAuthority = retry.paymentUrl.split("/").at(-1);
  assert.notEqual(retryAuthority, original);
  assert.equal((await sandbox(retryAuthority, "paid", winner.cookie)).status, 200);
  // The provider receipt is temporarily unavailable even though payment succeeded.
  const { rows: [receipt] } = await db.query(
    "DELETE FROM commerce.sandbox_payments WHERE authority = $1 RETURNING *", [retryAuthority],
  );
  assert.equal((await callback(retryAuthority)).status, 303);
  assert.equal((await order(createdOrder.orderId)).status, "pending");
  assert.deepEqual(await stock(bike), { on_hand: 1, reserved: 1 });
  await db.query(`
    INSERT INTO commerce.sandbox_payments (authority, payment_id, amount_irr, outcome, reference)
    VALUES ($1, $2, $3, $4, $5)
  `, [receipt.authority, receipt.payment_id, receipt.amount_irr, receipt.outcome, receipt.reference]);
  assert.deepEqual((await Promise.all([callback(retryAuthority), callback(retryAuthority)])).map((r) => r.status), [303, 303]);
  assert.equal((await order(createdOrder.orderId)).status, "paid");
  assert.deepEqual(await stock(bike), { on_hand: 0, reserved: 0 });
  assert.equal((await db.query("SELECT id FROM commerce.shipments WHERE order_id = $1", [createdOrder.orderId])).rowCount, 1);

  assert.equal((await cart(helmet, 2, winner.cookie)).status, 200);
  const lateQuote = await offer(winner.cookie, winner.address);
  const late = await json(await place(lateQuote, winner.cookie, winner.address));
  const lateAuthority = late.paymentUrl.split("/").at(-1);
  await db.query("UPDATE commerce.orders SET expires_at = now() - interval '1 minute' WHERE id = $1", [late.orderId]);
  await run(process.execPath, ["scripts/expire-orders.mjs"], { env });
  assert.equal((await order(late.orderId)).status, "expired");
  assert.deepEqual(await stock(helmet), { on_hand: 8, reserved: 0 });
  assert.equal((await sandbox(lateAuthority, "paid", winner.cookie)).status, 200);
  assert.equal((await callback(lateAuthority)).status, 303);
  assert.equal((await payment(lateAuthority)).status, "review");
  assert.deepEqual(await stock(helmet), { on_hand: 8, reserved: 0 });

  assert.equal((await cart(helmet, 1, winner.cookie)).status, 200);
  const cancel = await json(await place(await offer(winner.cookie, winner.address), winner.cookie, winner.address));
  assert.equal((await request(`/api/orders/${cancel.orderId}/payment`, { action: "cancel" }, winner.cookie)).status, 200);
  assert.equal((await order(cancel.orderId)).status, "cancelled");
  assert.deepEqual(await stock(helmet), { on_hand: 8, reserved: 0 });

  assert.equal((await cart(helmet, 1, winner.cookie)).status, 200);
  const mismatch = await json(await place(await offer(winner.cookie, winner.address), winner.cookie, winner.address));
  const mismatchAuthority = mismatch.paymentUrl.split("/").at(-1);
  await db.query("UPDATE commerce.sandbox_payments SET amount_irr = 1 WHERE authority = $1", [mismatchAuthority]);
  assert.equal((await sandbox(mismatchAuthority, "paid", winner.cookie)).status, 200);
  assert.equal((await callback(mismatchAuthority)).status, 303);
  assert.equal((await payment(mismatchAuthority)).status, "review");
  assert.equal((await order(mismatch.orderId)).status, "pending");
  assert.deepEqual(await stock(helmet), { on_hand: 8, reserved: 1 });

  await t.test("ride rewards are verified, personal and single-use", async () => {
    const ride = (data) => request("/api/ride", data, winner.cookie);
    assert.equal((await request("/api/ride", { action: "start" })).status, 401);
    const { run, seed } = await json(await ride({ action: "start" }));
    const { state, step } = createRide(seed);
    const moves = [[35, "U"], [94, "D"]];
    while (!state.crashed) step(moves.find(([tick]) => tick === state.tick)?.[1]);
    const data = { action: "finish", run, ticks: state.tick, moves, coins: 9999 };
    assert.equal((await ride(data)).status, 422);
    await db.query("UPDATE commerce.riders SET started=now()-interval '30 seconds' WHERE run=$1", [run]);
    const [reward, duplicate] = await Promise.all([ride(data).then(r => json(r)), ride(data).then(r => json(r))]);
    assert.deepEqual(reward, duplicate);
    assert.equal(reward.coins, 6);
    assert.equal(reward.amount, 20000);
    assert.match(reward.code, /^RIDE-[A-F0-9]{20}$/);
    await json(await cart(helmet, 1, loser.cookie));
    assert.equal((await applyCoupon(reward.code, loser.cookie)).status, 409);
    await json(await cart(helmet, 1, winner.cookie));
    assert.equal((await json(await applyCoupon(reward.code, winner.cookie))).discount, "200000");
    const quote = await offer(winner.cookie, winner.address);
    assert.equal(quote.discount, "200000");
    await json(await place(quote, winner.cookie, winner.address));
    await json(await cart(helmet, 1, winner.cookie));
    assert.equal((await applyCoupon(reward.code, winner.cookie)).status, 409);
  });

  await t.test("ride admin protects settings, snapshots each run and edits records without issuing coupons", async () => {
    const phone = "09121114413";
    const manager = await login(phone);
    const {rows:[{revision}]} = await db.query("SELECT revision FROM commerce.ride_settings");
    assert.deepEqual((await json(await request("/api/ride"))).prizes.at(-1),[30,10000000]);
    const settings = {entity:"ride_settings", revision, startSpeed:"۲۰", maxSpeed:20, coinCount:3,
      threshold0:7, threshold1:14, threshold2:27, amount0:31250, amount1:60000, amount2:10000000};
    const save = data => request("/api/admin", data, manager);
    assert.equal((await request("/api/admin", settings)).status,401);
    assert.equal((await save(settings)).status,403);
    await run(process.execPath, ["scripts/grant-admin.mjs",phone], {env});
    assert.equal((await request("/admin/ride",null,manager)).status,200);
    for (const invalid of [{startSpeed:22},{maxSpeed:41},{coinCount:0},{coinCount:5},
      {threshold0:3},{threshold2:12},{amount0:-1},{amount2:10000001},{amount1:1},{startSpeed:[11]}]) {
      assert.equal((await save({...settings,...invalid})).status,400);
    }
    await json(await save(settings));
    assert.equal((await save(settings)).status,409);
    const ride = data => request("/api/ride",data,loser.cookie);
    const session = await json(await ride({action:"start", rules:{coinCount:999}}));
    assert.deepEqual(session.rules,await json(await request("/api/ride")));
    assert.equal(session.rules.coinCount,3);
    assert.equal(session.rules.startSpeed,20);
    const {state,step} = createRide(session.seed,session.rules);
    const moves = [[31,"U"],[84,"D"]];
    while(!state.crashed) step(moves.find(([tick])=>tick===state.tick)?.[1]);
    assert.equal(state.coins,9);
    await json(await save({...settings, revision:revision+1, coinCount:1, startSpeed:9, amount0:12345}));
    const {rows:[rider]} = await db.query("UPDATE commerce.riders SET started=now()-interval '30 seconds' WHERE run=$1 RETURNING user_id",[session.run]);
    const data = {action:"finish",run:session.run,ticks:state.tick,moves,rules:{},amount:999999};
    const result = await json(await ride(data));
    assert.equal(result.amount,31250);
    assert.equal(result.coins,9);
    const record = {entity:"ride_record",id:session.run,user:rider.user_id,previous:result.best,best:"۱۲۳۴"};
    assert.equal((await request("/api/admin",record,loser.cookie)).status,403);
    assert.equal((await save({...record,best:-1})).status,400);
    await json(await save(record));
    assert.equal((await save(record)).status,409);
    assert.equal((await json(await ride(data))).best,1234);
    await json(await save({...record,previous:1234,best:0}));
    assert.deepEqual(await json(await ride(data)),{...result,best:0});
    const {rows:codes} = await db.query("SELECT code,value FROM commerce.coupons WHERE ride_owner=$1",[rider.user_id]);
    assert.deepEqual(codes,[{code:result.code,value:"312500"}]);
    const {rows:logs} = await db.query("SELECT action FROM commerce.admin_audit WHERE entity IN ('ride_record','ride_settings')");
    assert.equal(logs.length,4);
    const next = await json(await ride({action:"start"}));
    assert.equal(next.best,0);
    assert.equal(next.rules.coinCount,1);
    assert.equal((await save({...record,previous:0})).status,409);
  });
});
