import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { createServer as createSocket } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { Client } from "pg";

const run = promisify(execFile);

test("admin role, catalog operations, audit and shipment tracking", { timeout: 90000 }, async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  const admin = new Client({ connectionString: url.href });
  const name = `mrbike_admin_test_${randomUUID().replaceAll("-", "")}`;
  const workspace = await mkdtemp(join(tmpdir(), "mrbike-admin-"));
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
      PAYMENT_PROVIDER: "sandbox", MELIPAYAMAK_API_TOKEN: "integration-test-token", MELIPAYAMAK_PATTERN_ID: "91",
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
  async function login(phone) {
    await json(await request("/api/auth/phone-number/send-otp", { phoneNumber: phone }));
    const response = await request("/api/auth/phone-number/verify", { phoneNumber: phone, code: messages.get(phone) });
    await json(response);
    return cookiePart(response, "better-auth.session_token=");
  }

  const guest = await request("/admin");
  assert.equal(guest.status, 307);
  assert.equal(guest.headers.get("location"), "/admin-login");
  assert.equal((await request("/api/admin", { entity: "taxonomy" })).status, 401);

  const managerPhone = "09121115511";
  const legacyManager = await login(managerPhone);
  const customer = await login("09121115512");
  assert.equal((await request("/admin/catalog", null, legacyManager)).status, 404);
  assert.equal((await request("/api/admin", { entity: "taxonomy" }, customer)).status, 403);
  assert.equal((await request("/api/admin/media?action=upload", { ignored: true }, customer)).status, 403);
  await run(process.execPath, ["scripts/grant-admin.mjs", managerPhone], { env });
  assert.equal((await request("/admin/catalog", null, legacyManager)).status, 200);
  assert.equal((await request("/admin/orders", null, customer)).status, 404);
  const username = "test-manager";
  const password = randomBytes(24).toString("base64url");
  const provision = run(process.execPath, ["scripts/admin-password.mjs", username], { env });
  provision.child.stdin.end(password);
  await provision;
  assert.equal((await request("/api/auth/sign-in/email", { username, password: "wrong-password" })).status, 401);
  const adminLogin = await request("/api/auth/sign-in/email", { username, password });
  await json(adminLogin);
  const manager = cookiePart(adminLogin, "better-auth.session_token=");
  assert.ok(manager);
  assert.equal((await request("/admin/catalog", null, manager)).status, 200);
  assert.match(await (await request("/admin?days=30", null, manager)).text(), /فروش روزانه/);
  for (const section of ["inventory", "customers", "payments", "activity"]) {
    assert.equal((await request(`/admin/operations/${section}`, null, manager)).status, 200);
    assert.equal((await request(`/admin/operations/${section}`, null, customer)).status, 404);
  }
  const wrongOrigin = await fetch(origin + "/api/admin", {
    method: "POST", headers: { origin: "https://example.invalid", cookie: manager, "Content-Type": "application/json" }, body: "{}",
  });
  assert.equal(wrongOrigin.status, 403);

  const mutate = (body, status = 200) => request("/api/admin", body, manager).then((response) => json(response, status));
  async function libraryImage(path) {
    return (await json(await fetch(origin + "/api/admin/media?library=1&action=upload", {
      method: "POST", headers: { origin, cookie: manager, "Content-Type": "image/png" }, body: await readFile(path),
    }))).key;
  }
  const cover = await libraryImage("public/mr-bike.png");
  const second = await libraryImage("public/mrbike-wordmark.png");
  const category = await mutate({ entity: "taxonomy", initial_image_key: cover, initial_image_alt: "کوهستان", kind: "category", name: "دوچرخه کوهستان", slug: "admin-bikes", filter_keys: "قطر چرخ، جنس فریم" });
  await mutate({ entity: "taxonomy", kind: "category", id: category.id, name: "دوچرخه آزمایشی", slug: "admin-bikes" });
  const child = await mutate({ entity: "taxonomy", kind: "category", name: "زیردسته آزمایشی", slug: "admin-trail-category",
    parent_id: category.id, position: "4", description: "راهنمای دسته آزمایشی", seo_title: "عنوان سئو آزمایشی", seo_description: "توضیح سئو آزمایشی" });
  assert.equal((await mutate({ entity: "taxonomy", kind: "category", id: category.id, name: "دوچرخه آزمایشی",
    slug: "admin-bikes", parent_id: child.id }, 400)).code, "CATEGORY_CYCLE");
  const categoryUpload = await fetch(origin + `/api/admin/media?action=upload&category=${child.id}`, {
    method: "POST", headers: { origin, cookie: manager, "Content-Type": "image/png" }, body: await readFile("public/mr-bike.png"),
  });
  await json(categoryUpload);
  const categoryPage = await (await request("/shop/admin-trail-category")).text();
  assert.match(categoryPage, /راهنمای دسته آزمایشی/);
  assert.match(categoryPage, /\/api\/media\//);
  const filteredCategory = await (await request("/shop/admin-trail-category?available=1")).text();
  assert.match(filteredCategory, /<title>عنوان سئو آزمایشی/);
  assert.match(filteredCategory, /name="description" content="توضیح سئو آزمایشی"/);
  assert.match(filteredCategory, /rel="canonical" href="https:\/\/mrbikebbl.ir\/shop\/admin-trail-category"/);
  assert.match(filteredCategory, /property="og:image" content="https:\/\/mrbikebbl.ir\/api\/media\//);
  assert.match(filteredCategory, /"@type":"BreadcrumbList"/);
  assert.match(await (await request("/shop/admin-bikes")).text(), /<title>دوچرخه آزمایشی/);
  await mutate({entity:"blog_article", title:"راهنمای مسیر ۲", slug:"مسیر-ساحلی", summary:"شروع سفر", category:"سفر", body:"توضیحات سفر", active:true});
  assert.match(await (await request("/blog?q=مسير+2")).text(), /راهنمای مسیر ۲/);
  assert.equal((await request("/blog/" + encodeURIComponent("مسیر-ساحلی"))).status, 200);
  await mutate({entity:"taxonomy", kind:"brand", name:"برند شمال", slug:"برند-شمال"});
  assert.equal((await request("/brands/" + encodeURIComponent("برند-شمال"))).status, 200);
  const brand = await mutate({ entity: "taxonomy", kind: "brand", initial_image_key: second, name: "مستر بایک", slug: "sample-brand" });
  const productInput = { entity: "product", title: "دوچرخه پنل مدیریت", slug: "admin-trail",
    category_id: child.id, brand_id: brand.id, specs: { model: "Trail" }, active: false };
  assert.equal((await db.query("SELECT image_key FROM commerce.categories WHERE id=$1", [category.id])).rows[0].image_key, cover);
  assert.equal((await db.query("SELECT image_key FROM commerce.brands WHERE id=$1", [brand.id])).rows[0].image_key, second);
  const gallery = [{ key: cover, alt: "نما" }, { key: second, alt: "جزئیات" }];
  const product = await mutate({ ...productInput, gallery });
  await mutate({ entity: "gallery", product: product.id, gallery: [gallery[0], { key: "missing" }] }, 400);
  await mutate({ entity: "gallery", product: product.id, gallery });
  const photos = await db.query("SELECT storage_key AS key, alt_text AS alt FROM commerce.product_media WHERE product_id=$1 ORDER BY position", [product.id]);
  assert.deepEqual(photos.rows, [...gallery, ...gallery]);
  const variantInput = { entity: "variant", product_id: product.id, sku: "ADMIN-001", attributes: { "قطر چرخ": 29, "جنس فریم": "آلومینیوم" },
    price_irr: "120000000", compare_at_irr: "", on_hand: "4", active: true };
  const variant = await mutate(variantInput);
  assert.equal((await request("/product/admin-trail")).status, 404);
  await mutate({ ...productInput, id: product.id, active: true });
  await mutate({ ...variantInput, id: variant.id, price_irr: "110000000", compare_at_irr: "120000000", on_hand: "3" });
  assert.match(await (await request("/product/admin-trail")).text(), /۱۱٬۰۰۰٬۰۰۰ تومان/);
  assert.match(await (await request("/shop/admin-bikes")).text(), /دوچرخه پنل مدیریت/);
  const otherVariant = await mutate({ ...variantInput, sku: "ADMIN-002", attributes: { "قطر چرخ": 27, "جنس فریم": "کربن" } });
  const wheel = new URLSearchParams({ "attr:قطر چرخ": "29", "attr:جنس فریم": "آلومینیوم" });
  const match = await (await request(`/shop/admin-bikes?${wheel}`)).text();
  assert.match(match, /name="attr:قطر چرخ"/);
  assert.match(match, /دوچرخه پنل مدیریت/);
  assert.ok(match.includes("/product/admin-trail?variant=" + variant.id));
  assert.ok(!match.includes("ADMIN-002"), "Quick add must not offer a filtered-out variant");
  const bySku = await (await request("/search?q=ADMIN-۰۰۲")).text();
  assert.ok(bySku.includes("/product/admin-trail?variant=" + otherVariant.id));
  assert.ok(!bySku.includes("ADMIN-001"));
  const suggestions = await json(await request("/api/catalog/suggestions?q=ADMIN-002"));
  assert.equal(suggestions.products[0].variant_id, otherVariant.id);
  assert.equal(suggestions.products[0].price, "120000000");
  const chosen = await (await request("/product/admin-trail?variant=" + otherVariant.id)).text();
  assert.match(chosen, /class="product-sku"[^>]*>[^<]*<bdi>ADMIN-002<\/bdi>/);
  assert.match(await (await request("/admin/catalog?q=ADMIN-۰۰۲", null, manager)).text(), /دوچرخه پنل مدیریت/);
  const localNumber = await (await request("/admin/operations/customers?q=۰۹۱۲۱۱۱۵۵۱۲", null, manager)).text();
  assert.ok(localNumber.includes("09121115512"));
  wheel.set("attr:جنس فریم", "کربن");
  assert.match(await (await request(`/shop/admin-bikes?${wheel}`)).text(), /محصولی با این فیلترها پیدا نشد/);

  assert.match(await (await request("/search?q=ADMIN-001&minPrice=10000000&maxPrice=12000000")).text(), /دوچرخه پنل مدیریت/);

  await db.query("UPDATE commerce.inventory SET reserved=2 WHERE variant_id=$1", [variant.id]);
  assert.equal((await mutate({ ...variantInput, id: variant.id, on_hand: "1" }, 409)).code, "RESERVED_STOCK");
  const { rows: [inventory] } = await db.query("SELECT on_hand,reserved FROM commerce.inventory WHERE variant_id=$1", [variant.id]);
  assert.deepEqual(inventory, { on_hand: 3, reserved: 2 });
  const { rows: [log] } = await db.query("SELECT changes FROM commerce.admin_audit WHERE entity_id=$1 AND changes->'before'->>'price_irr' IS NOT NULL", [variant.id]);
  assert.equal(log.changes.before.price_irr, "120000000");
  assert.equal(log.changes.after.price_irr, "110000000");

  const upload = await fetch(origin + `/api/admin/media?action=upload&product=${product.id}&position=0`, {
    method: "POST", headers: { origin, cookie: manager, "Content-Type": "image/png" }, body: await readFile("public/mr-bike.png"),
  });
  await json(upload);
  const { rows: [media] } = await db.query("SELECT storage_key FROM commerce.product_media WHERE product_id=$1 ORDER BY position", [product.id]);
  const image = await request(`/api/media/${media.storage_key}`);
  assert.equal(image.headers.get("content-type"), "image/png");

  const { rows: [owner] } = await db.query('SELECT id FROM public."user" WHERE "phoneNumber"=$1', ["+989121115512"]);
  const { rows: [pending, paid] } = await db.query(`
    INSERT INTO commerce.orders(user_id, request_key, status, shipping_address, subtotal_irr, shipping_irr, expires_at)
    VALUES ($1,'admin-pending','pending','{}',110000000,0,now()+interval '10 minutes'),
           ($1,'admin-paid','paid','{"recipient":"خریدار نمونه"}',110000000,0,now()+interval '10 minutes')
    RETURNING id
  `, [owner.id]);
  await db.query(`
    INSERT INTO commerce.payments (order_id, provider, amount_irr, status, paid_at)
    VALUES ($1, 'sandbox', 110000000, 'paid', now())
  `, [paid.id]);
  assert.match(await (await request("/admin", null, manager)).text(), /۱۱٬۰۰۰٬۰۰۰ تومان/);
  assert.match(await (await request("/admin/operations/inventory?q=ADMIN-001", null, manager)).text(), /ADMIN-001/);
  assert.match(await (await request("/admin/operations/payments?q=sandbox", null, manager)).text(), /sandbox/);
  await db.query("INSERT INTO commerce.order_reservations (order_id) VALUES ($1)", [pending.id]);
  await db.query(`
    INSERT INTO commerce.order_items (order_id,variant_id,title,sku,quantity,unit_price_irr)
    VALUES ($1,$2,'دوچرخه نمونه','ADMIN-001',2,110000000)
  `, [pending.id, variant.id]);
  const { rows: [shipment] } = await db.query("INSERT INTO commerce.shipments (order_id, method) VALUES ($1,'پست') RETURNING id", [paid.id]);
  const ship = { entity: "order", id: paid.id, action: "ship", method: "پست", tracking_code: "TRACK-123", shipment_id: shipment.id };
  assert.equal((await mutate({ ...ship, id: pending.id, shipment_id: null }, 409)).code, "ORDER_NOT_PAID");
  assert.equal((await request("/api/admin", ship, customer)).status, 403);
  await mutate(ship);
  await mutate(ship);
  assert.match(await (await request(`/account/orders/${paid.id}`, null, customer)).text(), /TRACK-123/);
  assert.match(await (await request("/admin/orders?status=paid", null, manager)).text(), /خریدار نمونه/);
  await mutate({ ...ship, action: "deliver" });
  await mutate({ ...ship, action: "return" });
  await mutate({ entity: "order", id: pending.id, action: "cancel" });
  const { rows: [result] } = await db.query(`
    SELECT (SELECT status FROM commerce.shipments WHERE id=$1) AS shipment,
           (SELECT status FROM commerce.orders WHERE id=$2) AS cancelled,
           (SELECT reserved FROM commerce.inventory WHERE variant_id=$3) AS reserved
  `, [shipment.id, pending.id, variant.id]);
  assert.deepEqual(result, { shipment: "returned", cancelled: "cancelled", reserved: 0 });
  const { rows: [shippingLog] } = await db.query("SELECT count(*)::int AS count FROM commerce.admin_audit WHERE entity_id=$1 AND action='ship'", [paid.id]);
  assert.equal(shippingLog.count, 1);
});
