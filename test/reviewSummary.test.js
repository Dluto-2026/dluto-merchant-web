import test from "node:test";
import assert from "node:assert/strict";
import { changesFrom, contentProblems, packText, readiness, summarize } from "../src/workspace/reviewSummary.js";

const draft = {
  details: { name: "Egg Dum Biryani", description: "2 eggs", categoryId: "c1" },
  stepStatuses: { details: "COMPLETE", photos: "COMPLETE", selling: "INCOMPLETE", review: "INCOMPLETE" },
  variants: [{ id: "v1", label: "Half", unit: "COUNT", packQuantity: 1, priceMinor: 12900 },
    { id: "v2", label: "Full", unit: "GRAM", packQuantity: 1500, priceMinor: 19950 }],
  selling: { mode: "MANUAL", manualAvailable: true },
  gallery: { coverPhotoId: "p1", photos: [{ id: "p1", filename: "cover.jpg", status: "READY" }, { id: "p2", filename: "b.jpg", status: "READY" }] },
  catalog: { type: "RESTAURANT_DISH", dietary: "NON_VEG", allergenStatus: "NONE_DECLARED", allergens: [],
    packs: [{ variantId: "v1", mrpMinor: 15000, minOrderQuantity: 1, maxOrderQuantity: 20 }] },
};

test("sizes read as everyday words", () => {
  assert.equal(packText(1, "COUNT"), "1 piece");
  assert.equal(packText(6, "COUNT"), "6 pieces");
  assert.equal(packText(500, "GRAM"), "500 g");
  assert.equal(packText(1500, "GRAM"), "1.5 kg");
});

test("the summary uses names and rupees, never ids or codes", () => {
  const s = summarize(draft, [{ id: "c1", name: "Biryani" }]);
  assert.deepEqual(s.lines.slice(2), [["Category", "Biryani"], ["Type", "Restaurant dish"], ["Food type", "Non-vegetarian"], ["Allergens", "None"]]);
  assert.equal(s.options[0].price, "₹129");
  assert.equal(s.options[0].mrp, "₹150");
  assert.equal(s.options[0].limit, "1 to 20 per order");
  assert.equal(s.options[1].price, "₹199.50");
  assert.equal(s.options[1].size, "1.5 kg");
  assert.equal(s.photos, "2 of 2 ready. Cover photo: cover.jpg");
  assert.match(s.selling, /turn it on or off yourself.*available/);
});

test("readiness lists unfinished steps and ignores the review step itself", () => {
  const r = readiness(draft);
  assert.deepEqual(r.rows.map(row => [row.label, row.done]),
    [["Details", true], ["Photos", true], ["Selling options", false], ["Product content", false]]);
  assert.equal(r.ready, false);
});

test("a photo still processing blocks readiness", () => {
  const r = readiness({ ...draft, stepStatuses: { details: "COMPLETE", photos: "COMPLETE", selling: "COMPLETE" },
    gallery: { photos: [{ id: "p", status: "PROCESSING" }] } });
  assert.equal(r.ready, false);
  assert.equal(r.rows[1].hint, "A photo is still being prepared.");
});

test("an amendment lists what actually changes", () => {
  const current = { item: { name: "Egg Dum Biryani", description: "2 eggs" },
    variants: [{ id: "v1", label: "Half", priceMinor: 11900 }, { id: "v3", label: "Mini", priceMinor: 8000 }] };
  assert.deepEqual(changesFrom(draft, current), ["Half price: ₹119 → ₹129", "New selling option: Full at ₹199.50", "Selling option removed: Mini"]);
  assert.deepEqual(changesFrom(draft, { item: { name: "Egg Dum Biryani", description: "2 eggs" }, variants: [
    { id: "v1", label: "Half", priceMinor: 12900 }, { id: "v2", label: "Full", priceMinor: 19950 }] }), []);
  assert.deepEqual(changesFrom(draft, null), []);
});

const dish = { type: "RESTAURANT_DISH", dietary: "NON_VEG", allergenStatus: "NONE_DECLARED", facts: { ingredients: "Eggs, rice" } };

test("a dish needs ingredients before it can be published", () => {
  assert.deepEqual(contentProblems({ catalog: { ...dish, facts: { ingredients: " " } } }), ["Write the ingredients."]);
  assert.deepEqual(contentProblems({ catalog: dish }), []);
});

test("food type and allergen answers are required", () => {
  const out = contentProblems({ catalog: { ...dish, dietary: "UNKNOWN", allergenStatus: "UNKNOWN" } });
  assert.deepEqual(out, ["Choose the food type: Veg, Vegan or Non-veg.", "Say whether the item has allergens."]);
  assert.deepEqual(contentProblems({ catalog: { ...dish, dietary: "NOT_APPLICABLE" } }), ["Choose the food type: Veg, Vegan or Non-veg."]);
});

test("packaged products and raw meat have their own required facts", () => {
  const packaged = { ...dish, type: "PACKAGED_PRODUCT", facts: { ingredients: "Salt" } };
  assert.deepEqual(contentProblems({ catalog: packaged }), ["Write the brand.", "Write the manufacturer.", "Write how to store it."]);
  const meat = { type: "RAW_MEAT", dietary: "VEG", allergenStatus: "NONE_DECLARED", facts: {} };
  assert.deepEqual(contentProblems({ catalog: meat }), ["Raw meat must be marked Non-veg.", "Write the type of meat.", "Write the preparation state.", "Write how to store it.", "Write how to cook it."]);
});

test("no product content at all asks for the step to be filled in", () => {
  assert.deepEqual(contentProblems({}), ["Fill in the Product content step."]);
  assert.deepEqual(contentProblems({ catalog: { ...dish, facts: null } }), ["Write the ingredients."]);
});

test("readiness includes Product content and shows what is missing", () => {
  const ready = { stepStatuses: { details: "COMPLETE", photos: "COMPLETE", selling: "COMPLETE" }, catalog: dish, gallery: { photos: [] } };
  assert.equal(readiness(ready).ready, true);
  const missing = readiness({ ...ready, catalog: { ...dish, facts: {} } });
  assert.equal(missing.ready, false);
  assert.deepEqual(missing.rows.find(row => row.key === "catalog"), { key: "catalog", label: "Product content", done: false, hint: "Write the ingredients." });
});
