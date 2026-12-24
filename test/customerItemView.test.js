import test from "node:test";
import assert from "node:assert/strict";
import { customerItemView, humanizeKey } from "../src/workspace/customerItemView.js";

const base = {
  name: "Atta", description: "Fresh atta", dietaryClassification: "VEG", detailType: "PACKAGED_PRODUCT",
  available: true, availabilityReason: null, fromPriceMinor: 26500, fromStrikeMinor: 29500,
  allergenStatus: "NONE_DECLARED", allergenCodes: [], details: {},
  variants: [
    { id: "a", label: "5 kg", priceMinor: 26500, mrpMinor: 29500, available: true, minOrderQuantity: 1, maxOrderQuantity: 5 },
    { id: "b", label: "10 kg", priceMinor: 51000, mrpMinor: 51000, available: false, minOrderQuantity: 2, maxOrderQuantity: null },
  ],
  modifierGroups: [], photos: [],
};

test("humanizeKey turns codes into plain words", () => {
  assert.equal(humanizeKey("shelfLifeDays"), "Shelf life days");
  assert.equal(humanizeKey("NON_VEG"), "Non veg");
});

test("diet label and tone are plain", () => {
  assert.deepEqual(customerItemView(base).diet, { label: "Vegetarian", tone: "green" });
  assert.deepEqual(customerItemView({ ...base, dietaryClassification: "NON_VEG" }).diet, { label: "Non-vegetarian", tone: "red" });
  assert.equal(customerItemView({ ...base, dietaryClassification: null }).diet, null);
});

test("availability says whether customers can order", () => {
  assert.deepEqual(customerItemView(base).availability, { label: "Customers can order this", tone: "green" });
  assert.deepEqual(customerItemView({ ...base, available: false, availabilityReason: "STORE_CLOSED" }).availability, { label: "Shop is closed right now", tone: "amber" });
  assert.deepEqual(customerItemView({ ...base, available: false, availabilityReason: "SOLD_OUT_OR_PAUSED" }).availability, { label: "Sold out or paused right now", tone: "red" });
});

test("variants show price, discount and order limits", () => {
  const [a, b] = customerItemView(base).variants;
  assert.equal(a.label, "5 kg");
  assert.equal(a.priceMinor, 26500);
  assert.equal(a.strikeMinor, 29500);
  assert.equal(a.offPercent, 10);
  assert.equal(a.limit, "Up to 5 per order");
  assert.equal(b.strikeMinor, null);
  assert.equal(b.offPercent, null);
  assert.equal(b.limit, "Minimum 2 per order");
  assert.equal(b.available, false);
});

test("allergens and details become readable facts and skip empty values", () => {
  assert.equal(customerItemView(base).allergens, "No allergens declared");
  const view = customerItemView({ ...base, allergenStatus: "DECLARED", allergenCodes: ["MILK", "TREE_NUTS"], details: { brand: "Aashirvaad", shelfLifeDays: 90, note: "", nested: { a: 1 }, organic: true } });
  assert.equal(view.allergens, "Contains: Milk, Tree nuts");
  assert.deepEqual(view.facts, [["Brand", "Aashirvaad"], ["Shelf life days", "90"], ["Organic", "Yes"]]);
});

test("choice groups explain how many to pick", () => {
  const view = customerItemView({ ...base, modifierGroups: [{ id: "g", name: "Toppings", minSelections: 0, maxSelections: 2, options: [
    { id: "o", name: "Cheese", priceDeltaMinor: 2000, available: true }, { id: "p", name: "Olives", priceDeltaMinor: 0, available: false }] }] });
  assert.equal(view.groups[0].rule, "Optional, pick up to 2");
  assert.equal(view.groups[0].options[0].extraMinor, 2000);
  assert.equal(view.groups[0].options[1].extraMinor, null);
});

test("rating shows only when there are ratings", () => {
  assert.equal(customerItemView(base).rating, null);
  assert.deepEqual(customerItemView({ ...base, ratingCount: 12, averageStars: 4.46 }).rating, { stars: "4.5", count: 12 });
});
