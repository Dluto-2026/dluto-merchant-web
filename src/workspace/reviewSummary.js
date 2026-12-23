// Turns an item draft into plain-language review text for shopkeepers. Pure functions, no React.
export const rupee = minor => {
  const paise = Math.round(Number(minor) || 0);
  const whole = Math.floor(paise / 100), cents = paise % 100;
  return `₹${whole.toLocaleString("en-IN")}${cents ? `.${String(cents).padStart(2, "0")}` : ""}`;
};

const types = { RESTAURANT_DISH: "Restaurant dish", PACKAGED_PRODUCT: "Packaged product", RAW_MEAT: "Raw meat" };
const diets = { VEG: "Vegetarian", VEGAN: "Vegan", NON_VEG: "Non-vegetarian", NOT_APPLICABLE: "Not applicable", UNKNOWN: "Not stated" };

export function packText(quantity, unit) {
  const q = Number(quantity) || 0;
  if (unit === "GRAM") return q >= 1000 ? `${Number((q / 1000).toFixed(2))} kg` : `${q} g`;
  if (unit === "MILLILITRE") return q >= 1000 ? `${Number((q / 1000).toFixed(2))} litre` : `${q} ml`;
  return `${q} ${q === 1 ? "piece" : "pieces"}`;
}

function allergenText(catalog) {
  if (catalog?.allergenStatus === "NONE_DECLARED") return "None";
  if (catalog?.allergenStatus === "DECLARED") return (catalog.allergens ?? []).join(", ") || "Declared";
  if (catalog?.allergenStatus === "NOT_APPLICABLE") return "Not applicable";
  return "Not stated";
}

export function summarize(draft, categories = []) {
  const catalog = draft.catalog ?? {};
  const category = categories.find(entry => entry.id === draft.details?.categoryId);
  const packs = new Map((catalog.packs ?? []).map(pack => [pack.variantId, pack]));
  const photos = draft.gallery?.photos ?? [];
  const ready = photos.filter(photo => photo.status === "READY").length;
  const cover = photos.find(photo => photo.id === draft.gallery?.coverPhotoId);
  const lines = [
    ["Name", draft.details?.name || "Not entered"],
    ["Description", draft.details?.description || "Not entered"],
    ["Category", category?.name ?? (draft.details?.categoryId ? "Chosen" : "Not chosen")],
    ["Type", types[catalog.type] ?? "Not chosen"],
    ["Food type", diets[catalog.dietary] ?? "Not stated"],
    ["Allergens", allergenText(catalog)],
  ];
  const options = (draft.variants ?? []).map(variant => {
    const pack = packs.get(variant.id);
    const limit = pack?.minOrderQuantity && pack?.maxOrderQuantity
      ? `${pack.minOrderQuantity} to ${pack.maxOrderQuantity} per order` : null;
    return {
      id: variant.id, label: variant.label, size: packText(variant.packQuantity, variant.unit),
      price: rupee(variant.priceMinor), mrp: pack?.mrpMinor ? rupee(pack.mrpMinor) : null, limit,
    };
  });
  const selling = draft.selling?.mode === "MANUAL"
    ? `You turn it on or off yourself. Right now: ${draft.selling.manualAvailable ? "available" : "not available"}.`
    : "Availability follows your stock.";
  return {
    lines, options, selling,
    photos: photos.length ? `${ready} of ${photos.length} ready${cover ? `. Cover photo: ${cover.filename}` : ""}` : "No photos",
  };
}

const blank = value => value == null || String(value).trim() === "";

// Mirrors the server's publication rules (CatalogContentRules.publication) in plain words, so people are told before they press the button.
export function contentProblems(draft) {
  const catalog = draft?.catalog;
  if (!catalog) return ["Fill in the Product content step."];
  const out = [];
  const facts = catalog.facts ?? {};
  if (catalog.dietary === "UNKNOWN" || catalog.dietary === "NOT_APPLICABLE" || !catalog.dietary) out.push("Choose the food type: Veg, Vegan or Non-veg.");
  if (catalog.allergenStatus === "UNKNOWN" || catalog.allergenStatus === "NOT_APPLICABLE" || !catalog.allergenStatus) out.push("Say whether the item has allergens.");
  if (catalog.type === "RESTAURANT_DISH") {
    if (blank(facts.ingredients)) out.push("Write the ingredients.");
  } else if (catalog.type === "PACKAGED_PRODUCT") {
    if (blank(facts.ingredients)) out.push("Write the ingredients.");
    if (blank(facts.brand)) out.push("Write the brand.");
    if (blank(facts.manufacturer)) out.push("Write the manufacturer.");
    if (blank(facts.storageInstructions)) out.push("Write how to store it.");
  } else if (catalog.type === "RAW_MEAT") {
    if (catalog.dietary && catalog.dietary !== "NON_VEG" && catalog.dietary !== "UNKNOWN" && catalog.dietary !== "NOT_APPLICABLE") out.unshift("Raw meat must be marked Non-veg.");
    if (blank(facts.species)) out.push("Write the type of meat.");
    if (blank(facts.preparationState)) out.push("Write the preparation state.");
    if (blank(facts.storageInstructions)) out.push("Write how to store it.");
    if (blank(facts.cookingInstructions)) out.push("Write how to cook it.");
  }
  return out;
}

export function readiness(draft) {
  const steps = draft.stepStatuses ?? {};
  const rows = [["details", "Details"], ["photos", "Photos"], ["selling", "Selling options"]]
    .filter(([key]) => key in steps)
    .map(([key, label]) => ({ key, label, done: steps[key] === "COMPLETE" }));
  if (draft.gallery?.photos?.some(photo => photo.status !== "READY") || draft.processingPending) {
    const photo = rows.find(row => row.key === "photos");
    if (photo) photo.done = false, photo.hint = "A photo is still being prepared.";
  }
  const problems = contentProblems(draft);
  rows.push({ key: "catalog", label: "Product content", done: problems.length === 0, ...(problems.length ? { hint: problems.join(" ") } : {}) });
  return { rows, ready: rows.every(row => row.done) };
}

// What an amendment changes compared with what customers see now. `current` is the catalog read for the item.
export function changesFrom(draft, current) {
  if (!current?.item) return [];
  const out = [];
  if ((draft.details?.name ?? "") !== (current.item.name ?? "")) {
    out.push(`Name: ${current.item.name || "(empty)"} → ${draft.details?.name || "(empty)"}`);
  }
  if ((draft.details?.description ?? "") !== (current.item.description ?? "")) out.push("Description changed");
  const before = new Map((current.variants ?? []).map(variant => [variant.id, variant]));
  const now = new Set();
  for (const variant of draft.variants ?? []) {
    now.add(variant.id);
    const old = before.get(variant.id);
    if (!old) { out.push(`New selling option: ${variant.label} at ${rupee(variant.priceMinor)}`); continue; }
    if (old.priceMinor !== variant.priceMinor) out.push(`${variant.label} price: ${rupee(old.priceMinor)} → ${rupee(variant.priceMinor)}`);
    if ((old.label ?? "") !== (variant.label ?? "")) out.push(`Selling option renamed: ${old.label} → ${variant.label}`);
  }
  for (const [id, old] of before) if (!now.has(id)) out.push(`Selling option removed: ${old.label}`);
  return out;
}
