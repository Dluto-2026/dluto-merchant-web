import { test } from "node:test";
import assert from "node:assert/strict";
import { PREP_CHOICES, countdownClock, historyFilter, historyTotals, itemCount, itemsSummary, liveSections, newOrderIds, orderTag, prepProgress, secondsLeft, urgency } from "../src/workspace/ordersView.js";

const NOW = Date.parse("2026-12-02T10:00:00Z");

test("an order is named by the same four characters the customer and the rider see", () => {
  assert.equal(orderTag("2b1c9a40-7d3e-4f55-8a21-0c9d33aa71f3"), "71F3");
  assert.equal(orderTag(undefined), "");
});

test("the countdown never goes below zero and reads as minutes and seconds", () => {
  assert.equal(secondsLeft("2026-12-02T10:04:32Z", NOW), 272);
  assert.equal(secondsLeft("2026-12-02T09:59:00Z", NOW), 0);
  assert.equal(secondsLeft(undefined, NOW), null);
  assert.equal(countdownClock(272), "04:32");
  assert.equal(countdownClock(0), "00:00");
  assert.equal(countdownClock(-5), "00:00");
  assert.equal(countdownClock(3599), "59:59");
});

test("a decision turns urgent in the last two minutes and critical in the last one", () => {
  assert.equal(urgency(300), "calm");
  assert.equal(urgency(120), "soon");
  assert.equal(urgency(61), "soon");
  assert.equal(urgency(60), "critical");
  assert.equal(urgency(0), "critical");
  assert.equal(urgency(null), "calm");
});

test("prep progress counts from acceptance and flags lateness", () => {
  const order = { acceptedAt: "2026-12-02T09:50:00Z", prepMinutes: 15 };
  const midway = prepProgress(order, NOW);
  assert.equal(midway.minutesLeft, 5);
  assert.equal(midway.percent, 67);
  assert.equal(midway.overdue, false);
  assert.equal(midway.readyBy, "2026-12-02T10:05:00.000Z");
  const late = prepProgress(order, Date.parse("2026-12-02T10:08:00Z"));
  assert.equal(late.overdue, true);
  assert.equal(late.lateMinutes, 3);
  assert.equal(late.minutesLeft, 0);
  assert.equal(late.percent, 100);
  assert.equal(prepProgress({ prepMinutes: 15 }, NOW), null);
  assert.equal(prepProgress({ acceptedAt: "2026-12-02T09:50:00Z" }, NOW), null);
});

test("live orders are split into those to decide, those in prep and those waiting for pickup", () => {
  const orders = [{ state: "PLACED" }, { state: "ACCEPTED" }, { state: "PREPARING" }, { state: "READY_FOR_PICKUP" }, { state: "DELIVERED" }];
  const sections = liveSections(orders);
  assert.equal(sections.fresh.length, 1);
  assert.equal(sections.preparing.length, 2);
  assert.equal(sections.ready.length, 1);
  assert.deepEqual(liveSections(undefined), { fresh: [], preparing: [], ready: [] });
});

test("an order's size counts units, not lines", () => {
  assert.equal(itemCount({ lines: [{ quantity: 2 }, { quantity: 1 }] }), 3);
  assert.equal(itemCount({}), 0);
});

test("only an order that was not waiting before is new", () => {
  const orders = [{ subOrderId: "a", state: "PLACED" }, { subOrderId: "b", state: "PLACED" }, { subOrderId: "c", state: "ACCEPTED" }];
  assert.deepEqual(newOrderIds(["a"], orders), ["b"]);
  assert.deepEqual(newOrderIds(undefined, orders), ["a", "b"]);
  assert.deepEqual(newOrderIds(["a", "b"], orders), []);
});

const history = [
  { orderId: "00000000-0000-0000-0000-00000000c29f", state: "DELIVERED", itemsSubtotalMinor: 78700, lines: [{ name: "Hyderabadi Chicken Biryani" }, { name: "Egg Dum Biryani" }] },
  { orderId: "00000000-0000-0000-0000-00000000f810", state: "REJECTED", itemsSubtotalMinor: 48700, lines: [{ name: "Chicken Seekh Kebab" }] },
  { orderId: "00000000-0000-0000-0000-00000000ae61", state: "PICKED_UP", itemsSubtotalMinor: 47700, lines: [{ name: "Mutton Dum Biryani" }] },
];

test("history can be narrowed to orders that went through or did not", () => {
  assert.equal(historyFilter(history, "ALL", "").length, 3);
  assert.deepEqual(historyFilter(history, "DONE", "").map(order => orderTag(order.orderId)), ["C29F", "AE61"]);
  assert.deepEqual(historyFilter(history, "NOT_DONE", "").map(order => orderTag(order.orderId)), ["F810"]);
});

test("history is searched by order number or by what was ordered", () => {
  assert.deepEqual(historyFilter(history, "ALL", "#f810").map(order => orderTag(order.orderId)), ["F810"]);
  assert.deepEqual(historyFilter(history, "ALL", "biryani").map(order => orderTag(order.orderId)), ["C29F", "AE61"]);
  assert.deepEqual(historyFilter(history, "ALL", "mutton biryani").map(order => orderTag(order.orderId)), ["AE61"]);
  assert.deepEqual(historyFilter(history, "ALL", "pizza"), []);
});

test("history totals count what went through and what it was worth", () => {
  assert.deepEqual(historyTotals(history), { done: 2, notDone: 1, valueMinor: 126400 });
  assert.deepEqual(historyTotals(undefined), { done: 0, notDone: 0, valueMinor: 0 });
});

test("a closed order is summed up by its first items", () => {
  assert.equal(itemsSummary(history[0]), "Hyderabadi Chicken Biryani, Egg Dum Biryani");
  assert.equal(itemsSummary({ lines: [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }] }), "A, B +2 more");
  assert.equal(itemsSummary({}), "");
});

test("the quick prep times are fixed and ascending", () => {
  assert.deepEqual(PREP_CHOICES, [10, 15, 20, 30, 45]);
});
