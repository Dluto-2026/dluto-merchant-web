// Plain-language helpers for the Product content form. Pure functions, no React.
const words = code => {
  const text = String(code ?? "").toLowerCase().replaceAll("_", " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
};

export function rupeesToPaise(text, { allowNegative = false } = {}) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(text ?? "").trim());
  if (!match || (match[1] && !allowNegative)) return null;
  const paise = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0") || 0);
  return Number.isSafeInteger(paise) ? (match[1] ? -paise : paise) : null;
}

export function paiseToRupees(minor) {
  if (minor == null || !Number.isFinite(Number(minor))) return "";
  const value = Number(minor), sign = value < 0 ? "-" : "", abs = Math.abs(value);
  const whole = Math.floor(abs / 100), cents = abs % 100;
  return `${sign}${whole}${cents ? `.${String(cents).padStart(2, "0")}` : ""}`;
}

export function gramsToMg(text) {
  const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(String(text ?? "").trim());
  if (!match) return null;
  const mg = Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0") || 0);
  return Number.isSafeInteger(mg) ? mg : null;
}

export function mgToGrams(mg) {
  if (mg == null || !Number.isFinite(Number(mg))) return "";
  const whole = Math.floor(Number(mg) / 1000), rest = Number(mg) % 1000;
  return `${whole}${rest ? `.${String(rest).padStart(3, "0").replace(/0+$/, "")}` : ""}`;
}

const typeNames = {
  RESTAURANT_DISH: ["Restaurant dish", "Cooked food, made fresh for the customer"],
  PACKAGED_PRODUCT: ["Packaged product", "Sealed items with a brand, like biscuits or juice"],
  RAW_MEAT: ["Raw meat, fish or eggs", "Fresh or frozen, to be cooked at home"],
};
export const typeLabel = code => typeNames[code]?.[0] ?? words(code);
export const typeHint = code => typeNames[code]?.[1] ?? "";

export const DIETS = [
  { id: "VEG", label: "Vegetarian", hint: "No meat, fish or egg" },
  { id: "VEGAN", label: "Vegan", hint: "No milk or egg products either" },
  { id: "NON_VEG", label: "Non-veg", hint: "Contains meat, fish or egg" },
];

const allergenNames = {
  GLUTEN: "Gluten (wheat, maida)", CRUSTACEANS: "Crustaceans (prawn, crab)", EGGS: "Eggs", FISH: "Fish", PEANUTS: "Peanuts", SOY: "Soy",
  MILK: "Milk (dairy)", TREE_NUTS: "Tree nuts (almond, cashew)", SESAME: "Sesame (til)", MUSTARD: "Mustard (sarson)", CELERY: "Celery",
  LUPIN: "Lupin", MOLLUSCS: "Molluscs (squid, oyster)", SULPHITES: "Sulphites",
};
export const ALLERGEN_CODES = Object.keys(allergenNames);
export const allergenLabel = code => allergenNames[code] ?? words(code);

const unitNames = { COUNT: "Pieces", GRAM: "Grams", MILLILITRE: "Millilitres" };
export const unitLabel = code => unitNames[code] ?? words(code);

export const PREPARATION_STATES = [["FRESH", "Fresh"], ["CHILLED", "Chilled"], ["FROZEN", "Frozen"], ["COOKED", "Cooked"]];

const field = (key, label, hint, extra = {}) => ({ key, label, hint, required: false, ...extra });

// Which facts to ask for, in order. `required` mirrors the server's publication rules (CatalogContentRules.publication).
export function factFields(type) {
  const ingredients = field("ingredients", "Ingredients", "List the main ingredients, separated by commas.", { kind: "area" });
  const brand = field("brand", "Brand name", "As printed on the pack.");
  const manufacturer = field("manufacturer", "Made by", "The company that makes it.");
  const storage = field("storageInstructions", "How to store it", "For example: Keep refrigerated.", { kind: "area" });
  const cooking = field("cookingInstructions", "How to cook or serve it", "For example: Heat for 2 minutes.", { kind: "area" });
  const country = field("countryOfOrigin", "Country of origin", "For example: India.");
  const species = field("species", "Type of meat or fish", "For example: Chicken, Mutton, Rohu.");
  const prep = field("preparationState", "How it is sold", "Fresh, chilled or frozen.", { kind: "prep" });
  const need = (f, required = true) => ({ ...f, required });
  if (type === "PACKAGED_PRODUCT") {
    return { primary: [need(ingredients), need(brand), need(manufacturer), need(storage)], more: [cooking, country, species, prep] };
  }
  if (type === "RAW_MEAT") {
    return { primary: [need(species), need(prep), need(storage), need(cooking)], more: [ingredients, brand, manufacturer, country] };
  }
  return { primary: [need(ingredients)], more: [storage, cooking, brand, manufacturer, country, species, prep] };
}
