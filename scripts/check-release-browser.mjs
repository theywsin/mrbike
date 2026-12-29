import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const origin = process.argv[2] ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_BIN ?? (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "chromium");
const profile = await mkdtemp(join(tmpdir(), "mrbike-browser-"));
const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let socket;
let startupError;
chrome.on("error", (error) => { startupError = error; });

async function until(check) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (startupError) throw startupError;
    try {
      const result = await check();
      if (result) return result;
    } catch { /* Wait for Chromium or page navigation. */ }
    await sleep(100);
  }
  throw new Error("Browser did not reach expected state");
}

try {
  const port = await until(async () => (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
  const target = await until(async () => {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    return targets.find((entry) => entry.type === "page" && entry.webSocketDebuggerUrl);
  });
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  const pending = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    if (message.error) task.reject(new Error(message.error.message));
    else task.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id;
    pending.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const get = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;
  async function navigate(path) {
    await send("Page.navigate", { url: origin + path });
    await until(() => get(`location.pathname === ${JSON.stringify(path)} && document.readyState === "complete"`));
  }
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  for (const width of [320, 390, 768, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    for (const path of ["/", "/shop", "/product/sample-mountain-bike", "/admin-login", "/404"]) {
      await navigate(path);
      if (path === "/" && width < 768) {
        await until(() => get("!!document.querySelector('.store-home .home-content')"));
        assert.deepEqual(await get("[...document.querySelectorAll('.mobile-dock a')].map(a => a.pathname)"),
          ["/", "/shop", "/cart", "/account"]);
        assert.ok(await get(`document.querySelector('.header-actions a[href="/search"]').offsetWidth >= 44`));
        const count = await get("document.querySelectorAll('.home-rail').length");
        for (let i = 0; i < count; i++) {
          const rail = `document.querySelectorAll('.home-rail')[${i}]`;
          if (!await get(`${rail}.scrollWidth > ${rail}.clientWidth + 1`)) continue;
          if (await get(`${rail}.matches('.product-grid, .category-grid')`)) {
            assert.ok(await get(`!${rail}.nextElementSibling?.classList.contains('home-rail-controls')`));
            await get(`${rail}.scrollTo({ left: -${rail}.scrollWidth, behavior: 'instant' })`);
            await until(() => get(`${rail}.scrollLeft < -1`));
            continue;
          }
          const controls = rail + ".nextElementSibling";
          await until(() => get(`!${controls}.hidden`));
          await get(`${controls}.querySelector('button:last-child').click()`);
          await until(() => get(`${rail}.scrollLeft < -1 && ${controls}.querySelector('button').getAttribute('aria-disabled') === 'false'`));
          await get(`${controls}.querySelector('button').click()`);
          await until(() => get(`Math.abs(${rail}.scrollLeft) < 1`));
        }
      }
      if (path === "/404") {
        await until(() => get("!!document.querySelector('.detour h1')"));
        assert.deepEqual(await get("[...document.querySelectorAll('.detour nav a')].map(a => a.pathname)"), ["/shop", "/"]);
        assert.equal(await get("document.querySelector('.detour form[role=search]').getAttribute('action')"), "/search");
        await until(() => get("[...document.querySelectorAll('.detour img')].some(i=>i.naturalWidth>0)"));
      }
      if (path === "/admin-login") {
        await until(() => get("getComputedStyle(document.querySelector('.store-header')).display === 'none'"));
      }
      if (path === "/shop") {
        await until(() => get("document.querySelector('.catalog-options summary')?.offsetWidth > 0"));
        assert.ok(await get("!document.querySelector('.catalog-options').open"));
        await get("document.querySelector('.catalog-options summary').click()");
        await until(() => get("document.querySelector('.catalog-extra-filters summary').offsetWidth > 0"));
        await get("document.querySelector('.catalog-extra-filters summary').click()");
        await until(() => get("document.querySelector('input[name=minPrice]').offsetWidth > 0"));
      }
      if (path.startsWith("/product/") && width < 768) {
        await until(() => get("!!document.querySelector('.buy-buttons') && !document.querySelector('.mobile-dock').offsetWidth"));
        assert.equal(await get("getComputedStyle(document.querySelector('.buy-buttons')).position"), "fixed");
      }
      assert.equal(await get("document.documentElement.dir"), "rtl", path);
      assert.ok(await get("document.documentElement.scrollWidth <= innerWidth"), `${path} at ${width}px`);
    }
  }
  await navigate("/");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  assert.equal(await get("document.activeElement.classList.contains('skip-link')"), true);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await until(() => get("location.hash === '#main-content'"));
  assert.equal(await get("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
  assert.equal(await get("getComputedStyle(document.querySelector('.theme-toggle')).transitionDuration"), "0s");
  await navigate("/product/sample-mountain-bike");
  const schema = JSON.parse(await get("document.querySelector('script[type=\"application/ld+json\"]').textContent"));
  assert.equal(schema["@type"], "Product");
  assert.ok(schema.offers.some((offer) => offer.sku === "SAMPLE-MTB-M" && offer.price === "325000000" && offer.priceCurrency === "IRR"));
  assert.ok(schema.offers.some((offer) => offer.sku === "SAMPLE-MTB-L" && offer.availability.endsWith("/OutOfStock")));
  await until(() => get("Array.from(document.querySelectorAll('.detail-gallery img')).some(image => decodeURIComponent(image.currentSrc).includes('/api/media/') && image.naturalWidth > 0)"));
  const old = await fetch(origin + "/legacy/sample-mountain-bike", { redirect: "manual" });
  assert.equal(old.status, 308);
  assert.equal(old.headers.get("location"), "/product/sample-mountain-bike");
  for (const path of ["/404", "/product/stage7-missing", "/unknown/stage7-missing"]) {
    const missing = await fetch(origin + path);
    assert.equal(missing.status, 404, path);
    assert.match(await missing.text(), /صفحه پیدا نشد/);
  }
  console.log("Verified four viewport widths, RTL, keyboard, reduced motion, product JSON-LD, images, legacy redirect and 404.");
} finally {
  socket?.close();
  if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
    chrome.kill();
    await once(chrome, "exit");
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
