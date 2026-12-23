import test from "node:test";
import assert from "node:assert/strict";
import { describeEvent, describeMovement, formatQuantity } from "../src/workspace/historyText.js";

test("an availability pause names the option and the end time", () => {
  const out = describeEvent({ action: "VARIANT_AVAILABILITY", changes: { childId: "v1", available: false, unavailableUntil: "2026-11-07 18:30:00" } },
    { v1: "Single Egg" }, value => `at ${value}`);
  assert.equal(out.title, "Single Egg paused until at 2026-11-07 18:30:00");
  assert.equal(out.tone, "warn");
});

test("resuming reads as available again, and an unknown option still has plain words", () => {
  assert.equal(describeEvent({ action: "MODIFIER_AVAILABILITY", changes: { childId: "x", available: true } }).title, "An add-on available again");
  assert.equal(describeEvent({ action: "VARIANT_AVAILABILITY", changes: { available: true } }).title, "A selling option available again");
});

test("published amendments show the reason and photo counts, never raw codes", () => {
  const out = describeEvent({ action: "APPLY_AMENDMENT", changes: { reason: "New photo", beforePhotos: 1, afterPhotos: 3 } });
  assert.equal(out.title, "Changes published");
  assert.deepEqual(out.notes, ["Photos: 1 before, 3 now", "New photo"]);
});

test("on, off and removed are explained for customers", () => {
  assert.equal(describeEvent({ action: "ENABLE" }).title, "Item turned on");
  assert.match(describeEvent({ action: "DISABLE" }).notes[0], /can't see or order/);
  assert.equal(describeEvent({ action: "ARCHIVE" }).tone, "bad");
});

test("an unknown action falls back to readable words", () => {
  assert.equal(describeEvent({ action: "SOME_NEW_THING" }).title, "Some new thing");
});

test("quantities use kg for large gram amounts and singular units", () => {
  assert.equal(formatQuantity(500, "GRAM"), "500 g");
  assert.equal(formatQuantity(2500, "GRAM"), "2.5 kg");
  assert.equal(formatQuantity(1, "UNIT"), "1 unit");
  assert.equal(formatQuantity(12, "UNIT"), "12 units");
});

test("stock movements say what happened and how much is left", () => {
  const added = describeMovement({ type: "RECEIVE", onHandDelta: 5000, onHandAfter: 7500, reasonCode: "DELIVERY" }, "GRAM");
  assert.equal(added.amount, "+5 kg");
  assert.equal(added.left, "Now 7.5 kg");
  assert.equal(added.why, "Delivery received");
  assert.deepEqual(added.notes, []);
  const back = describeMovement({ type: "RELEASE", onHandDelta: 0, onHandAfter: 140, reasonCode: "ORDER_REJECTED", reason: "Stock hold released." }, "UNIT");
  assert.equal(back.title, "Put back in stock");
  assert.equal(back.why, "Order was rejected");
  assert.deepEqual(back.notes, []);
});

test("the note the portal fills in by itself is not repeated, but a typed note is shown", () => {
  const auto = describeMovement({ type: "RECEIVE", onHandDelta: 10, onHandAfter: 105, reasonCode: "DELIVERY", reason: "Stock received" }, "UNIT");
  assert.deepEqual(auto.notes, []);
  const typed = describeMovement({ type: "RECEIVE", onHandDelta: 10, onHandAfter: 105, reasonCode: "DELIVERY", reason: "Sudha truck, bill 4471" }, "UNIT");
  assert.deepEqual(typed.notes, ["Sudha truck, bill 4471"]);
});
