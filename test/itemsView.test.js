import test from "node:test";
import assert from "node:assert/strict";
import { applyView, stockLevel, viewCounts } from "../src/workspace/itemsView.js";

const pool = (onHand, extra = {}) => ({ id: "p" + onHand, onHand, reserved: 0, safetyBuffer: 0, lowStockThreshold: 10, active: true, baseUnit: "UNIT", ...extra });
const item = (name, status, pools, extra = {}) => ({ id: name, name, description: "", status, inventory: pools ? { pools, untrackedSellingOptions: 0 } : null, ...extra });
const items = [
  item("Atta", "ENABLED", [pool(100)]),
  item("Butter", "DISABLED", [pool(5)]),
  item("Chai", "ENABLED", [pool(0)]),
  item("Dal", "ENABLED", [pool(40), pool(8)]),
  item("Eggs", "ENABLED", [], { inventory: { pools: [], untrackedSellingOptions: 1 } }),
];
const names = list => list.map(entry => entry.name);

test("stock level uses the lowest pool and ignores untracked items", () => {
  assert.equal(stockLevel(items[0]), 100);
  assert.equal(stockLevel(items[3]), 8);
  assert.equal(stockLevel(items[4]), null);
  assert.equal(stockLevel({ name: "x" }), null);
});

test("filters by selling state and by stock that needs attention", () => {
  assert.deepEqual(names(applyView(items, { filter: "on" })), ["Atta", "Chai", "Dal", "Eggs"]);
  assert.deepEqual(names(applyView(items, { filter: "off" })), ["Butter"]);
  assert.deepEqual(names(applyView(items, { filter: "attention" })), ["Butter", "Chai", "Dal"]);
  assert.equal(applyView(items, { filter: "all" }).length, 5);
});

test("sorts by stock, putting items without tracking last either way", () => {
  assert.deepEqual(names(applyView(items, { sort: "stock-low" })), ["Chai", "Butter", "Dal", "Atta", "Eggs"]);
  assert.deepEqual(names(applyView(items, { sort: "stock-high" })), ["Atta", "Dal", "Butter", "Chai", "Eggs"]);
  assert.deepEqual(names(applyView([...items].reverse(), { sort: "name" })), ["Atta", "Butter", "Chai", "Dal", "Eggs"]);
  assert.deepEqual(names(applyView([...items].reverse(), { sort: "default" })), ["Eggs", "Dal", "Chai", "Butter", "Atta"]);
});

test("search matches name or description, ignoring case and spaces", () => {
  const list = [item("Tata Salt", "ENABLED", null, { description: "iodized" }), item("Atta", "ENABLED", null)];
  assert.deepEqual(names(applyView(list, { search: "  SALT " })), ["Tata Salt"]);
  assert.deepEqual(names(applyView(list, { search: "iodi" })), ["Tata Salt"]);
  assert.equal(applyView(list, { search: "zzz" }).length, 0);
});

test("counts for the filter buttons", () => {
  assert.deepEqual(viewCounts(items), { all: 5, on: 4, off: 1, attention: 3 });
});

import { itemStatus, stockMeter } from "../src/workspace/itemsView.js";

test("every item gets one clear status: colour, label and what it means for customers", () => {
  assert.deepEqual(itemStatus(items[0]), { tone: "green", label: "On sale", hint: "Customers can order this now." });
  assert.deepEqual(itemStatus(items[1]), { tone: "grey", label: "Turned off", hint: "Customers can't see this item." });
  assert.deepEqual(itemStatus(items[2]), { tone: "red", label: "Out of stock", hint: "On sale, but customers can't order it until you add stock." });
  assert.deepEqual(itemStatus(items[3]), { tone: "amber", label: "Running low", hint: "On sale. Add stock soon." });
  assert.deepEqual(itemStatus(items[4]), { tone: "green", label: "On sale", hint: "Stock is not tracked for this item." });
});

test("a turned-off item stays grey even when stock is empty", () => {
  assert.equal(itemStatus(item("Z", "DISABLED", [pool(0)])).tone, "grey");
});

test("stock meter fills up to four times the low-stock level and never leaves 0 to 100", () => {
  assert.equal(stockMeter(items[0]), 100);
  assert.equal(stockMeter(items[2]), 0);
  assert.equal(stockMeter(item("M", "ENABLED", [pool(20)])), 50);
  assert.equal(stockMeter(items[4]), null);
});

import { neediestPool } from "../src/workspace/itemsView.js";

test("'needs attention first' puts out-of-stock, then low, then healthy, then turned-off items", () => {
  assert.deepEqual(names(applyView(items, { sort: "attention" })), ["Chai", "Dal", "Atta", "Eggs", "Butter"]);
});

test("the stock pool to restock is the one with the least available", () => {
  assert.equal(neediestPool(items[3]).onHand, 8);
  assert.equal(neediestPool(items[4]), null);
});

import { groupByStatus } from "../src/workspace/itemsView.js";

test("items are grouped into sections by status, worst first, skipping empty sections", () => {
  const groups = groupByStatus(items);
  assert.deepEqual(groups.map(group => [group.tone, group.title, names(group.items)]), [
    ["red", "Out of stock", ["Chai"]],
    ["amber", "Running low", ["Dal"]],
    ["green", "On sale", ["Atta", "Eggs"]],
    ["grey", "Turned off", ["Butter"]],
  ]);
  assert.deepEqual(groupByStatus([items[0]]).map(group => group.title), ["On sale"]);
  assert.deepEqual(groupByStatus([]), []);
});

test("inside a section the lowest stock comes first", () => {
  const list = [item("A", "ENABLED", [pool(30)]), item("B", "ENABLED", [pool(20)])];
  assert.deepEqual(names(groupByStatus(list)[0].items), ["B", "A"]);
});
