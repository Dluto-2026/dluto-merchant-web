import { test } from "node:test";
import assert from "node:assert/strict";
import { availableStock, stockHealth, stockQuantity } from "../src/workspace/stockBalance.js";

test("inventory counts and badges subtract reservations and the safety buffer", () => {
  const pool = { active: true, onHand: 20, reserved: 7, safetyBuffer: 3, lowStockThreshold: 10 };
  assert.equal(availableStock(pool), 10);
  assert.equal(stockHealth(pool).label, "Low stock");
  assert.equal(stockHealth({ ...pool, onHand: 21 }).label, "In stock");
  assert.equal(stockHealth({ ...pool, onHand: 7 }).label, "No stock available");
  assert.equal(stockHealth({ ...pool, active: false }).label, "Inactive pool");
  assert.equal(stockQuantity(1200, "GRAM"), "1,200 g");
});
