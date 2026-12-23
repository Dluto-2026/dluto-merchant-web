// Stock entry in everyday units. The shop stores whole grams or whole pieces; people type kilograms, grams or pieces.
export function toBaseQuantity(text, unit, baseUnit) {
  const value = String(text ?? "").trim();
  if (baseUnit === "GRAM" && unit === "KG") {
    const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(value);
    if (!match) return null;
    const grams = Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0") || 0);
    return Number.isSafeInteger(grams) ? grams : null;
  }
  if (!/^\d+$/.test(value)) return null;
  const whole = Number(value);
  return Number.isSafeInteger(whole) ? whole : null;
}

export function displayQuantity(value, baseUnit) {
  if (baseUnit !== "GRAM") return { text: value == null ? "" : String(value), unit: "PIECES" };
  if (value == null) return { text: "", unit: "KG" };
  if (value >= 1000 && value % 1000 === 0) return { text: String(value / 1000), unit: "KG" };
  if (value >= 1000) return { text: String(Number((value / 1000).toFixed(3))), unit: "KG" };
  return { text: String(value), unit: "G" };
}

const reasons = {
  receive: { reasonCode: "DELIVERY", note: "Stock received" },
  count: { reasonCode: "PHYSICAL_COUNT", note: "Stock counted" },
  policy: { reasonCode: "POLICY_CHANGE", note: "Stock alert settings changed" },
};
const wasteKinds = {
  DAMAGE: { reasonCode: "DAMAGE", note: "Stock damaged" },
  SPOILAGE: { reasonCode: "SPOILAGE", note: "Stock spoiled" },
  OTHER: { reasonCode: "OTHER", note: "Stock removed" },
};
export const reasonFor = (operation, wasteKind = "OTHER") => operation === "waste" ? wasteKinds[wasteKind] ?? wasteKinds.OTHER : reasons[operation];

export function stockOperations(canManagePolicy) {
  const base = [
    { id: "receive", label: "I received stock", hint: "Add new stock that arrived" },
    { id: "count", label: "I counted my stock", hint: "Set the exact amount you have now" },
    { id: "waste", label: "Some stock was thrown away", hint: "Remove damaged or spoiled stock" },
  ];
  return canManagePolicy ? [...base, { id: "policy", label: "Change low-stock alert", hint: "When to warn that stock is low" }] : base;
}
