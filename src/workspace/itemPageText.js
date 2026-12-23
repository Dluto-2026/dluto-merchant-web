// Plain words for the published item page. Pure functions, no React.
const sentence = code => {
  const text = String(code ?? "").toLowerCase().replaceAll("_", " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
};

const reasons = {
  APPROVED_GALLERY_REQUIRED: "Add at least one photo and choose a cover photo.",
  NO_ACTIVE_VARIANT: "Add at least one selling option.",
  PRIMARY_CATEGORY_REQUIRED: "Choose a category for this item.",
  CATEGORY_PATH_INACTIVE: "The chosen category is not available right now. Choose another one.",
  ITEM_ARCHIVED: "This item was removed.",
};
export const readinessText = code => reasons[code] ?? sentence(code);

const states = { ENABLED: "On sale", DISABLED: "Turned off", ARCHIVED: "Removed" };
export const itemStateLabel = status => states[status] ?? sentence(status);

export function itemToggle(status, readinessReasons) {
  if (status === "ENABLED") return { action: "disable", label: "Turn off", note: "Customers will not see it until you turn it on again." };
  if (status === "DISABLED") {
    return (readinessReasons ?? []).length
      ? { action: null, label: "Turn on", note: "Fix the points above first." }
      : { action: "enable", label: "Turn on", note: "Customers will be able to see and order it." };
  }
  return { action: null, label: "", note: "" };
}

export function selectionRule(min, max) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return "";
  if (min <= 0) return `Optional, up to ${max}`;
  return min === max ? `Customer must choose ${min}` : `Customer must choose ${min} to ${max}`;
}

export const archiveWarning = name =>
  `Remove "${name}" permanently? Customers will no longer see it. This cannot be undone.`;
