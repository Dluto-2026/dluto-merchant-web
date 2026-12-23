import test from "node:test";
import assert from "node:assert/strict";
import { allergenLabel, factFields, gramsToMg, mgToGrams, paiseToRupees, rupeesToPaise, typeLabel, unitLabel } from "../src/workspace/contentForm.js";

test("rupees typed by a person become whole paise, and back", () => {
  assert.equal(rupeesToPaise("49.50"), 4950);
  assert.equal(rupeesToPaise("49"), 4900);
  assert.equal(rupeesToPaise("0.5"), 50);
  assert.equal(rupeesToPaise("  120 "), 12000);
  assert.equal(rupeesToPaise("49.555"), null);
  assert.equal(rupeesToPaise("abc"), null);
  assert.equal(rupeesToPaise("-5"), null);
  assert.equal(rupeesToPaise("-5", { allowNegative: true }), -500);
  assert.equal(rupeesToPaise(""), null);
  assert.equal(paiseToRupees(4950), "49.50");
  assert.equal(paiseToRupees(4900), "49");
  assert.equal(paiseToRupees(-500), "-5");
  assert.equal(paiseToRupees(null), "");
});

test("grams typed by a person become whole milligrams, and back", () => {
  assert.equal(gramsToMg("12.5"), 12500);
  assert.equal(gramsToMg("0.001"), 1);
  assert.equal(gramsToMg("3"), 3000);
  assert.equal(gramsToMg("1.2345"), null);
  assert.equal(gramsToMg("-1"), null);
  assert.equal(gramsToMg(""), null);
  assert.equal(mgToGrams(12500), "12.5");
  assert.equal(mgToGrams(3000), "3");
  assert.equal(mgToGrams(1), "0.001");
  assert.equal(mgToGrams(undefined), "");
});

test("codes read as everyday words", () => {
  assert.equal(typeLabel("RESTAURANT_DISH"), "Restaurant dish");
  assert.equal(typeLabel("RAW_MEAT"), "Raw meat, fish or eggs");
  assert.equal(allergenLabel("TREE_NUTS"), "Tree nuts (almond, cashew)");
  assert.equal(allergenLabel("SOMETHING_NEW"), "Something new");
  assert.equal(unitLabel("COUNT"), "Pieces");
  assert.equal(unitLabel("GRAM"), "Grams");
  assert.equal(unitLabel("MILLILITRE"), "Millilitres");
});

test("required facts follow the product type, matching the server's publication rules", () => {
  const required = type => factFields(type).primary.filter(field => field.required).map(field => field.key);
  assert.deepEqual(required("RESTAURANT_DISH"), ["ingredients"]);
  assert.deepEqual(required("PACKAGED_PRODUCT"), ["ingredients", "brand", "manufacturer", "storageInstructions"]);
  assert.deepEqual(required("RAW_MEAT"), ["species", "preparationState", "storageInstructions", "cookingInstructions"]);
  assert.ok(factFields("RESTAURANT_DISH").more.some(field => field.key === "countryOfOrigin"));
  const all = ["RESTAURANT_DISH", "PACKAGED_PRODUCT", "RAW_MEAT"].flatMap(type => [...factFields(type).primary, ...factFields(type).more].map(f => f.key));
  assert.ok(["ingredients", "brand", "manufacturer", "storageInstructions", "cookingInstructions", "preparationState", "species", "countryOfOrigin"].every(key => all.includes(key)));
});
