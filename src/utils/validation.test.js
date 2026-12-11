import assert from "node:assert/strict";
import test from "node:test";
import { MAX_AMOUNT, parsePositiveAmount, parsePositiveInteger } from "./validation.js";

test("amount validation accepts bounded positive whole amounts only", () => {
  assert.equal(parsePositiveAmount("1 250"), 1250);
  assert.equal(parsePositiveAmount(String(MAX_AMOUNT)), MAX_AMOUNT);
  assert.equal(parsePositiveAmount(""), null);
  assert.equal(parsePositiveAmount("-5"), null);
  assert.equal(parsePositiveAmount("1.5"), null);
  assert.equal(parsePositiveAmount(String(MAX_AMOUNT + 1)), null);
  assert.equal(parsePositiveAmount("9007199254740992"), null);
});

test("quantity validation accepts positive safe integers only", () => {
  assert.equal(parsePositiveInteger("12"), 12);
  assert.equal(parsePositiveInteger("0"), null);
  assert.equal(parsePositiveInteger("2.5"), null);
  assert.equal(parsePositiveInteger("9007199254740992"), null);
});
