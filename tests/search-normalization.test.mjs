import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeSearchText } from "../src/server/search-normalization.mjs";

test("Persian search treats Arabic letters, digits and word separators equivalently", () => {
  assert.equal(normalizeSearchText("  كِيت\u200cدوچرخه\u00a0٢٩  "), "کیت دوچرخه 29");
  assert.equal(normalizeSearchText("کیت\tدوچرخه ۲۹"), "کیت دوچرخه 29");
});

test("normalization preserves SKU punctuation and discards mark-only queries", () => {
  assert.equal(normalizeSearchText("SAMPLE-MTB_۲۹%"), "sample-mtb_29%");
  assert.equal(normalizeSearchText("\u200cــَِّ"), "");
  assert.notEqual(normalizeSearchText("دوچخه"), normalizeSearchText("دوچرخه"));
});
