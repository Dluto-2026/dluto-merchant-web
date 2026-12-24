// Turns the raw customer-item response into plain words and numbers for shopkeepers.
export function humanizeKey(key) {
  const words = String(key).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const diets = {
  VEG: { label: "Vegetarian", tone: "green" },
  VEGAN: { label: "Vegan", tone: "green" },
  NON_VEG: { label: "Non-vegetarian", tone: "red" },
};

function availabilityOf(item) {
  if (item.available) return { label: "Customers can order this", tone: "green" };
  if (item.availabilityReason === "STORE_CLOSED") return { label: "Shop is closed right now", tone: "amber" };
  return { label: "Sold out or paused right now", tone: "red" };
}

function limitText(variant) {
  const min = variant.minOrderQuantity, max = variant.maxOrderQuantity;
  if (Number.isFinite(max) && max > 0) return `Up to ${max} per order`;
  if (Number.isFinite(min) && min > 1) return `Minimum ${min} per order`;
  return null;
}

function variantView(variant) {
  const price = variant.priceMinor, mrp = variant.mrpMinor;
  const discounted = Number.isFinite(price) && Number.isFinite(mrp) && mrp > price;
  return {
    id: variant.id, label: variant.label, available: Boolean(variant.available), priceMinor: price,
    strikeMinor: discounted ? mrp : null, offPercent: discounted ? Math.round(((mrp - price) / mrp) * 100) : null,
    limit: limitText(variant),
  };
}

function allergenText(item) {
  const codes = (item.allergenCodes ?? []).map(humanizeKey);
  if (codes.length) return `Contains: ${codes.join(", ")}`;
  if (item.allergenStatus === "NONE_DECLARED") return "No allergens declared";
  return null;
}

function factsOf(details) {
  return Object.entries(details ?? {}).flatMap(([key, value]) => {
    if (typeof value === "boolean") return [[humanizeKey(key), value ? "Yes" : "No"]];
    if (typeof value === "number") return [[humanizeKey(key), String(value)]];
    if (typeof value === "string" && value.trim()) return [[humanizeKey(key), value.trim()]];
    return [];
  });
}

function ruleText(group) {
  const min = group.minSelections ?? 0, max = group.maxSelections ?? 0;
  if (min === 0) return `Optional, pick up to ${max}`;
  if (min === max) return `Pick exactly ${min}`;
  return `Pick ${min} to ${max}`;
}

export function customerItemView(item) {
  const hasRating = Number.isFinite(item.ratingCount) && item.ratingCount > 0 && Number.isFinite(item.averageStars);
  return {
    name: item.name,
    description: item.description || "",
    diet: diets[item.dietaryClassification] ?? null,
    availability: availabilityOf(item),
    variants: (item.variants ?? []).map(variantView),
    allergens: allergenText(item),
    facts: factsOf(item.details),
    groups: (item.modifierGroups ?? []).map(group => ({
      id: group.id, name: group.name, rule: ruleText(group),
      options: (group.options ?? []).map(option => ({
        id: option.id, name: option.name, available: Boolean(option.available),
        extraMinor: Number.isFinite(option.priceDeltaMinor) && option.priceDeltaMinor > 0 ? option.priceDeltaMinor : null,
      })),
    })),
    rating: hasRating ? { stars: item.averageStars.toFixed(1), count: item.ratingCount } : null,
  };
}
