export const availableStock = pool => Math.max(0, pool.onHand - pool.reserved - pool.safetyBuffer);

export function stockHealth(pool) {
  const available = availableStock(pool);
  if (!pool.active) return { label: "Inactive pool", tone: "neutral" };
  if (available === 0) return { label: "No stock available", tone: "red" };
  if (available <= (pool.lowStockThreshold ?? 0)) return { label: "Low stock", tone: "amber" };
  return { label: "In stock", tone: "green" };
}

export function stockQuantity(amount, baseUnit) {
  const unit = baseUnit === "GRAM" ? "g" : amount === 1 ? "unit" : "units";
  return `${amount.toLocaleString("en-IN")} ${unit}`;
}
