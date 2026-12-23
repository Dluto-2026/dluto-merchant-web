// Plain-language rules for the "Pending changes" inbox. Pure functions, no React.
const STEPS = ["details", "photos", "selling"];

// `catalogDone` is the Product content step; it is not in the list's step statuses, so it is passed in once the draft has been read.
export function stepProgress(draft, catalogDone) {
  const statuses = draft?.stepStatuses ?? {};
  const known = typeof catalogDone === "boolean";
  const done = STEPS.filter(step => statuses[step] === "COMPLETE").length + (known && catalogDone ? 1 : 0);
  const total = STEPS.length + (known ? 1 : 0);
  return { done, total, complete: done === total };
}

export function changeKind(purpose, changes) {
  if (purpose !== "AMEND") return "new";
  if (!Array.isArray(changes) || changes.length === 0) return "edit";
  if (changes.every(line => line.includes(" price: "))) return "price";
  if (changes.every(line => line.startsWith("Photos"))) return "photo";
  return "edit";
}

const titles = { new: "New dish", price: "Price change", photo: "Photo change", edit: "Edit" };

export function kindTitle(kind, itemName) {
  return `${titles[kind] ?? titles.edit} · ${String(itemName ?? "").trim() || "Untitled item"}`;
}

export function cardState(draft, { canPublish, catalogDone }) {
  const { complete } = stepProgress(draft, catalogDone);
  if (canPublish) {
    return complete
      ? { label: "Ready to publish", action: "publish", actionLabel: "Review and publish" }
      : { label: "Still being prepared", action: "open", actionLabel: "Open draft" };
  }
  return complete
    ? { label: "Waiting for the Owner to publish", action: "view", actionLabel: "View" }
    : { label: "Not finished yet", action: "open", actionLabel: "Continue editing" };
}

const newestFirst = (a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""));

export function splitDrafts(items) {
  const list = items ?? [];
  return {
    pending: list.filter(item => item.status === "DRAFT").sort(newestFirst),
    past: list.filter(item => item.status === "FINALIZED").sort(newestFirst),
  };
}

const KNOWN_STEPS = ["details", "photos", "selling", "catalog", "review"];

export function pickStep(requested, available) {
  return KNOWN_STEPS.includes(requested) && Array.isArray(available) && available.includes(requested) ? requested : "details";
}

// `drafts` are full draft reads (purpose, targetItemId) merged with their list rows (id, updatedAt).
export function pickOpenEdit(drafts, itemId) {
  const matches = (drafts ?? []).filter(draft => draft.purpose === "AMEND" && draft.targetItemId === itemId);
  return matches.sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")))[0]?.id ?? null;
}

export function draftHeading(draft) {
  const title = String(draft?.details?.name ?? "").trim() || "Untitled item";
  const amending = draft?.purpose === "AMEND";
  const note = draft?.status === "FINALIZED" ? "This item has been published."
    : amending ? "Customers still see the old version until it is published." : "Customers can't see it until it is published.";
  return { title, kind: amending ? "Editing a published item" : "New item", note };
}
