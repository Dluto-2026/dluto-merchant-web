import { availableStock } from "./stockBalance.js";

// The lowest available amount across an item's stock pools, or null when nothing is tracked.
export function stockLevel(entry) {
  const pools = entry?.inventory?.pools ?? [];
  if (!pools.length) return null;
  return Math.min(...pools.map(availableStock));
}

function needsAttention(entry) {
  return (entry?.inventory?.pools ?? []).some(pool => {
    if (!pool.active) return false;
    return availableStock(pool) <= (pool.lowStockThreshold ?? 0);
  });
}

const isOn = entry => entry.status === "ENABLED";
const filters = {
  all: () => true,
  on: isOn,
  off: entry => !isOn(entry),
  attention: needsAttention,
};

function byStock(direction) {
  return (a, b) => {
    const left = stockLevel(a), right = stockLevel(b);
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return direction * (left - right);
  };
}

// 0 out of stock, 1 running low, 2 fine or not tracked, 3 turned off.
function attentionRank(entry) {
  const status = itemStatus(entry);
  return status.tone === "red" ? 0 : status.tone === "amber" ? 1 : status.tone === "grey" ? 3 : 2;
}

const sorts = {
  default: null,
  attention: (a, b) => attentionRank(a) - attentionRank(b) || byStock(1)(a, b),
  name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  "stock-low": byStock(1),
  "stock-high": byStock(-1),
};

export function applyView(items, { search = "", filter = "all", sort = "default" } = {}) {
  const words = search.trim().toLowerCase();
  const kept = items.filter(entry => (filters[filter] ?? filters.all)(entry)
    && (!words || `${entry.name} ${entry.description ?? ""}`.toLowerCase().includes(words)));
  const order = sorts[sort];
  return order ? [...kept].sort(order) : kept;
}

export function viewCounts(items) {
  return {
    all: items.length,
    on: items.filter(filters.on).length,
    off: items.filter(filters.off).length,
    attention: items.filter(filters.attention).length,
  };
}

export const neediestPool = entry => {
  const pools = (entry?.inventory?.pools ?? []).filter(pool => pool.active);
  return pools.length ? pools.reduce((low, pool) => availableStock(pool) < availableStock(low) ? pool : low) : null;
};

// How full the stock meter is: full at four times the low-stock level (20 units when no level is set).
export function stockMeter(entry) {
  const pool = neediestPool(entry);
  if (!pool) return null;
  const full = pool.lowStockThreshold > 0 ? pool.lowStockThreshold * 4 : 20;
  return Math.max(0, Math.min(100, Math.round(availableStock(pool) / full * 100)));
}

// One status for the whole item, so a shopkeeper never has to combine "on sale" and "in stock" in their head.
export function itemStatus(entry) {
  if (!isOn(entry)) return { tone: "grey", label: "Turned off", hint: "Customers can't see this item." };
  const pool = neediestPool(entry);
  if (!pool) return { tone: "green", label: "On sale", hint: entry?.inventory?.untrackedSellingOptions ? "Stock is not tracked for this item." : "Customers can order this now." };
  const available = availableStock(pool);
  if (available === 0) return { tone: "red", label: "Out of stock", hint: "On sale, but customers can't order it until you add stock." };
  if (available <= (pool.lowStockThreshold ?? 0)) return { tone: "amber", label: "Running low", hint: "On sale. Add stock soon." };
  return { tone: "green", label: "On sale", hint: "Customers can order this now." };
}

const sections = [
  { tone: "red", title: "Out of stock", note: "On sale, but customers can't order these until you add stock." },
  { tone: "amber", title: "Running low", note: "Add stock soon so they don't run out." },
  { tone: "green", title: "On sale", note: "Customers can order these now." },
  { tone: "grey", title: "Turned off", note: "Customers can't see these items." },
];

// Splits items into sections by status (worst first). Within a section, the lowest stock comes first.
export function groupByStatus(items) {
  return sections
    .map(section => ({ ...section, items: items.filter(entry => itemStatus(entry).tone === section.tone).sort(byStock(1)) }))
    .filter(section => section.items.length);
}
