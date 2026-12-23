# Pending changes: draft management for the vendor portal

Date: 2026-12-21. Status: approved by the owner in conversation ("go ahead"). Not committed.

## Intent and why

Shopkeepers and home-kitchen owners with little formal education use this portal. A Manager can change an item (price, photo, details, a new dish), but only the shop **Owner** can finalize (apply) the change. Today a Manager's finished draft just sits in a "Drafts" list that mixes new dishes, edits and 16 old finished entries; nothing tells the Owner a change is waiting, nothing tells the Manager it is waiting for the Owner, and nobody can tell a price change from a new dish. Success: a Manager saves a change, the Owner sees it waiting the next time they open the portal, reviews what changes, and publishes it in one clear step. The Manager can see the status without asking.

## Goals

- One inbox of **pending changes** for the shop, visible on Shop overview and at the top of Catalog.
- Each change says what it is in plain words ("Price change", "New dish", "Photo change", "Edit"), which dish, how many steps are done, and when it was saved.
- Owner: finished changes show **Review and publish**; unfinished ones show "still being prepared".
- Manager: finished changes show **Waiting for the Owner to publish**; published ones move to past changes.
- Finished history ("Finalized") moves out of the main list into **Past changes**.
- Opening Edit on a dish that already has an open edit draft reopens that draft instead of creating a second one.

## Non-goals / anti-goals

- No change to who may publish: finalizing stays Owner-only (decided in conversation).
- No hard block on Managers editing. Changes are still saved as drafts first.
- Not a redesign of the five editor steps; the step editors stay as they are.
- Anti-goal: adding more buttons or settings. Each card has one primary action.

## Constraints

- Audience: low-literacy users. Plain words, no ids, no codes, pickers over typing (see memory `vendor-portal-audience-simple-ui`).
- Keep auth, capability, version and idempotency behaviour of the existing draft commands. No new write endpoints in Phase 1.
- Draft list API (`GET /merchant/stores/{store}/item-onboarding`) returns only: id, itemName, status, stepStatuses, updatedAt, version, categoryId, resultItemId, storeId. It does not say who saved a draft, whether it is an edit or a new dish, or which item an edit targets (the full draft read does: `purpose`, `targetItemId`).

## Approaches considered

1. **Portal-only inbox first, server fields later (chosen).** Build the inbox, titles, progress, status wording and past-changes split using the existing list API plus the full draft read for kind and target. Add "by whom", Discard and optional Owner SMS in Phase 2 on the server. Trade-off: Phase 1 shows "by a Manager" without a name.
2. Server-first: add actor and kind fields to the list API, then build the portal once. Cleaner data, but nothing visible until both sides are done.
3. Change the rule so Managers can publish: removes the waiting step, but it is a business-rule change the owner did not choose.

## Design

### Pending changes card (Catalog and Shop overview)

For each draft with status DRAFT:

- Title: "Price change · Egg Dum Biryani", "New dish · Egg Roll", "Photo change · …", or "Edit · …". Kind comes from the draft: `purpose` NEW or AMEND; for AMEND the specific kind comes from comparing the draft with the item's current content (reuse `changesFrom` in `reviewSummary.js`: only prices changed → price change; only photos/gallery → photo change; otherwise edit). If the comparison cannot be loaded, show "Edit".
- Progress: "3 of 3 steps done" from `stepStatuses` (details, photos, selling).
- Saved time (existing `orderTime`).
- Primary action by role and readiness (role from the shop capabilities: `MANAGE_TEAM` marks the Owner, matching how the portal already tells Owners apart; the finalize permission itself is `configuration.canPublish`):
  - Can publish and all steps done: **Review and publish** (opens the Review step).
  - Can publish, steps unfinished: "Still being prepared" and **Open draft**.
  - Cannot publish, all steps done: label "Waiting for the Owner to publish"; **View**.
  - Cannot publish, steps unfinished: **Continue editing**.
- Count in the heading: "3 changes waiting".

### Past changes

A collapsed "Past changes" section lists FINALIZED drafts (name, date, link to the catalog item). They no longer appear among pending changes.

### Duplicate edit drafts

Before creating an amendment (`Edit item`, `Change price`, photo edit), check the open drafts for one with `purpose` AMEND and the same `targetItemId`; if found, open it.

### Wording

Replace the draft list chip "In progress" with the status wording above; "Resume draft" becomes "Continue editing" or "Review and publish".

## Phase 2 (server, separate plan)

- Return `updatedBy` (name or masked phone) and `purpose`/`targetItemId` in the list view so cards say "by Ravi" without extra reads.
- A Discard action for unwanted drafts (nothing exists today; an ABANDONED status is already filterable).
- Optional SMS or in-app message to the Owner when a change is ready (notification service exists but is only used for sign-in codes; real SMS, so last and opt-in).

## Left to the builder

Exact component split, CSS, and the per-draft reads for kind detection (limit to the visible page; cache by draft id and version). Treat any draft read failure as "Edit" and never block the card.

## Calls I made (not decided by the owner)

- Phase 1 shows no "by whom" at all (the list API does not return it); names wait for Phase 2.
- Kind detection by comparison, with "Edit" as the safe fallback.
- Past changes collapsed by default.
