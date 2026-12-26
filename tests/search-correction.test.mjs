import { test } from "node:test";
import assert from "node:assert/strict";
import { correctSearchTerm } from "../src/server/search-correction.mjs";

test("corrects a missing, extra, replaced or transposed letter", () => {
  for (const term of ["دوچخه", "دوچررخه", "دوچرکه", "دوچخره"]) {
    assert.equal(correctSearchTerm(term + " كوهستان", ["دوچرخه کوهستان"]), "دوچرخه کوهستان");
  }
});

test("leaves known words, codes, and ambiguous or distant matches alone", () => {
  for (const term of ["دوچرخه", "MTB-024", "دو", "نامربوط", "باریک"]) {
    assert.equal(correctSearchTerm(term, ["دوچرخه", "تاریک", "ناریک"]), null);
  }
});
