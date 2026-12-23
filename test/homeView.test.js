import test from "node:test";
import assert from "node:assert/strict";
import { greeting, statusCard, kolkataClock, ordersTile, salesTile, changesTile, stockTile } from "../src/workspace/homeView.js";

// 2026-12-21 is a Monday. 14:00Z is 19:30 in India.
const evening = new Date("2026-12-21T14:00:00Z");
const week = {
  Monday: { open: true, slots: [{ startTime: "09:00", endTime: "23:30" }] },
  Tuesday: { open: true, slots: [{ startTime: "10:00:00", endTime: "23:59:59" }] },
  Wednesday: { open: false, slots: [] },
};

test("India clock and greeting", () => {
  assert.deepEqual(kolkataClock(evening), { day: "Monday", minutes: 19 * 60 + 30 });
  assert.equal(greeting(new Date("2026-12-21T02:00:00Z")), "Good morning");
  assert.equal(greeting(new Date("2026-12-21T08:00:00Z")), "Good afternoon");
  assert.equal(greeting(evening), "Good evening");
  assert.equal(greeting(new Date("2026-12-21T20:30:00Z")), "Good evening");
});

test("open shop says when it closes tonight", () => {
  const card = statusCard({ status: "ACTIVE", availabilityReason: "OPEN", operatingHours: week }, evening);
  assert.deepEqual(card, { tone: "open", title: "Open now", detail: "Open until 11:30 pm today", reopen: false });
});

test("open until the end of the day reads as midnight", () => {
  const tuesday = new Date("2026-12-22T14:00:00Z");
  assert.equal(statusCard({ status: "ACTIVE", availabilityReason: "OPEN", operatingHours: week }, tuesday).detail, "Open until midnight today");
});

test("outside hours says when it opens next", () => {
  const early = new Date("2026-12-21T01:00:00Z"); // 06:30 Monday
  assert.equal(statusCard({ status: "ACTIVE", availabilityReason: "OUTSIDE_HOURS", operatingHours: week }, early).detail, "Opens today at 9:00 am");
  const late = new Date("2026-12-21T18:00:00Z"); // 23:30 Monday, after close
  const card = statusCard({ status: "ACTIVE", availabilityReason: "OUTSIDE_HOURS", operatingHours: week }, late);
  assert.deepEqual([card.tone, card.title, card.detail], ["later", "Closed for now", "Opens tomorrow at 10:00 am"]);
  const tue = new Date("2026-12-22T19:00:00Z");
  assert.equal(statusCard({ status: "ACTIVE", availabilityReason: "OUTSIDE_HOURS", operatingHours: week }, tue).detail, "Opens Monday at 9:00 am");
});

test("a shop closed by hand can be reopened; a shop with no hours says so", () => {
  const closed = statusCard({ status: "CLOSE", operatingHours: week }, evening);
  assert.deepEqual(closed, { tone: "closed", title: "Shop closed", detail: "Customers can browse the menu but can't place new orders.", reopen: true });
  assert.equal(statusCard({ status: "ACTIVE", availabilityReason: "OUTSIDE_HOURS", operatingHours: {} }, evening).detail, "Opening hours are not set yet");
});

test("shops not yet live are not shown as open", () => {
  assert.equal(statusCard({ status: "PENDING_ACTIVATION" }, evening).tone, "closed");
  assert.equal(statusCard({ status: "SUSPENDED" }, evening).title, "Shop suspended");
});

test("tiles call out what needs attention and stay calm otherwise", () => {
  assert.deepEqual(ordersTile(2), { tone: "attention", value: "2", label: "orders waiting", action: "Open orders" });
  assert.deepEqual(ordersTile(1), { tone: "attention", value: "1", label: "order waiting", action: "Open orders" });
  assert.deepEqual(ordersTile(0), { tone: "calm", value: "0", label: "No orders waiting", action: "Open orders" });
  assert.deepEqual(salesTile({ grossSalesMinor: 124000, orders: 6 }), { tone: "calm", value: "₹1,240", label: "sold today", note: "6 orders", action: "See earnings" });
  assert.equal(salesTile({ grossSalesMinor: 0, orders: 0 }).note, "No orders yet");
  assert.equal(changesTile(2, true).action, "Review");
  assert.equal(changesTile(2, false).label, "changes waiting for the Owner");
  assert.equal(changesTile(0, true).tone, "calm");
  assert.deepEqual(stockTile(3), { tone: "attention", value: "3", label: "items low on stock", action: "Check stock" });
  assert.equal(stockTile(0).label, "Stock looks fine");
});

import { pausedState } from "../src/workspace/homeView.js";

test("orders paused by the shop show on the home screen until the pause ends", () => {
  const now = new Date("2026-12-21T14:00:00Z");
  assert.deepEqual(pausedState({ pausedUntil: "2026-12-21T15:00:00Z", version: 4 }, now), { until: "2026-12-21T15:00:00Z", version: 4, canPause: true });
  assert.equal(pausedState({ pausedUntil: "2026-12-21T15:00:00Z", version: 4, canPause: false }, now).canPause, false);
  assert.equal(pausedState({ pausedUntil: "2026-12-21T13:00:00Z", version: 4 }, now), null);
  assert.equal(pausedState({ pausedUntil: null }, now), null);
  assert.equal(pausedState(null, now), null);
  assert.equal(pausedState({ pausedUntil: "not a date" }, now), null);
});

import { openItemsTab, takeItemsTab } from "../src/workspace/homeView.js";

const fakeStorage = () => { const data = {}; return { getItem: key => data[key] ?? null, setItem: (key, value) => { data[key] = String(value); }, removeItem: key => { delete data[key]; } }; };

test("a home tile can ask the items page to open on a particular tab, once", () => {
  const storage = fakeStorage();
  openItemsTab(storage, "stock");
  assert.equal(takeItemsTab(storage), "stock");
  assert.equal(takeItemsTab(storage), "catalog");
});

test("an unknown or missing tab falls back to the item list", () => {
  const storage = fakeStorage();
  assert.equal(takeItemsTab(storage), "catalog");
  openItemsTab(storage, "nonsense");
  assert.equal(takeItemsTab(storage), "catalog");
  openItemsTab(storage, "drafts");
  assert.equal(takeItemsTab(storage), "drafts");
});
