import test from "node:test";
import assert from "node:assert/strict";
import { displayQuantity, reasonFor, stockOperations, toBaseQuantity } from "../src/workspace/stockInput.js";

test("people type kilograms or grams, the shop stores grams", () => {
  assert.equal(toBaseQuantity("2.5", "KG", "GRAM"), 2500);
  assert.equal(toBaseQuantity("2", "KG", "GRAM"), 2000);
  assert.equal(toBaseQuantity("0.001", "KG", "GRAM"), 1);
  assert.equal(toBaseQuantity("500", "G", "GRAM"), 500);
  assert.equal(toBaseQuantity("500.5", "G", "GRAM"), null);
  assert.equal(toBaseQuantity("1.2345", "KG", "GRAM"), null);
});

test("pieces are whole numbers, zero is allowed (nothing left), junk is not", () => {
  assert.equal(toBaseQuantity("12", "PIECES", "COUNT"), 12);
  assert.equal(toBaseQuantity("0", "PIECES", "COUNT"), 0);
  assert.equal(toBaseQuantity("1.5", "PIECES", "COUNT"), null);
  assert.equal(toBaseQuantity("", "PIECES", "COUNT"), null);
  assert.equal(toBaseQuantity("abc", "G", "GRAM"), null);
  assert.equal(toBaseQuantity("-3", "PIECES", "COUNT"), null);
});

test("stored amounts are shown in the friendliest unit", () => {
  assert.deepEqual(displayQuantity(2500, "GRAM"), { text: "2.5", unit: "KG" });
  assert.deepEqual(displayQuantity(2000, "GRAM"), { text: "2", unit: "KG" });
  assert.deepEqual(displayQuantity(750, "GRAM"), { text: "750", unit: "G" });
  assert.deepEqual(displayQuantity(40, "COUNT"), { text: "40", unit: "PIECES" });
  assert.deepEqual(displayQuantity(null, "GRAM"), { text: "", unit: "KG" });
});

test("the plain choices set the reason the server needs", () => {
  assert.deepEqual(reasonFor("receive"), { reasonCode: "DELIVERY", note: "Stock received" });
  assert.deepEqual(reasonFor("count"), { reasonCode: "PHYSICAL_COUNT", note: "Stock counted" });
  assert.deepEqual(reasonFor("waste", "DAMAGE"), { reasonCode: "DAMAGE", note: "Stock damaged" });
  assert.deepEqual(reasonFor("waste", "SPOILAGE"), { reasonCode: "SPOILAGE", note: "Stock spoiled" });
  assert.deepEqual(reasonFor("waste", "OTHER"), { reasonCode: "OTHER", note: "Stock removed" });
  assert.deepEqual(reasonFor("policy"), { reasonCode: "POLICY_CHANGE", note: "Stock alert settings changed" });
});

test("changing the low-stock alert is only offered to people allowed to", () => {
  assert.deepEqual(stockOperations(false).map(op => op.id), ["receive", "count", "waste"]);
  assert.deepEqual(stockOperations(true).map(op => op.id), ["receive", "count", "waste", "policy"]);
  assert.equal(stockOperations(true)[0].label, "I received stock");
});
