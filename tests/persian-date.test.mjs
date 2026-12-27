import { test } from "node:test";
import assert from "node:assert/strict";
import { persianToIso } from "../src/server/persian-date.mjs";

test("Persian coupon dates validate leap days and accept Persian digits", () => {
  assert.equal(persianToIso("۱۴۰۳/۱۲/۳۰"), "2025-03-20");
  assert.equal(persianToIso("۱۴۰۴/۱۲/۳۰"), null);
  assert.equal(persianToIso("۱۴۰۴/۰۱/۰۱"), "2025-03-21");
});
