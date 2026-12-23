# Pending Changes (Phase 1, portal only) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mixed "Drafts" list with a plain "Pending changes" inbox that tells the Owner what is waiting to be published and tells a Manager that their finished change is waiting for the Owner.

**Architecture:** Pure helpers (`pendingChanges.js`) decide kind, progress, wording and grouping; one React component (`PendingChanges.jsx`) renders cards and reads each pending draft once (cached by id and version) to learn its kind. `ItemsPage.jsx` swaps its list for the component, adds a Catalog-tab banner, and `editItem` reopens an existing edit draft. No server changes.

**Tech Stack:** React 19, Vite, `node --test` (tests live in `test/*.test.js`, pure functions only), existing `itemApi` / `catalogApi`.

**Spec:** `docs/superpowers/specs/2026-12-21-pending-changes-design.md`

## Global Constraints

- Plain words for low-literacy users; no ids, enum codes or technical terms on screen.
- Finalizing stays Owner-only: the only permission input is `configuration.canPublish`.
- Do not add write endpoints; keep existing draft commands, versions and idempotency untouched.
- Draft list items only carry: `id, itemName, status, stepStatuses, updatedAt, version, categoryId, resultItemId, storeId`. Pending drafts use lowercase step keys `details, photos, selling, review`; finalized ones use uppercase (`DONE`).
- Run `npm test` and `npm run build` in `merchant-onboarding-web`; rebuild the portal with `docker compose -f docker-compose.local.yml up -d --build vendor` in `dluto-backend`. Do not commit (owner has not asked; work is uncommitted by design).

## Review Focus

- A pending draft whose detail read fails: card still shows, titled "Edit", never blocks the list.
- No pending drafts: friendly empty state ("Nothing is waiting"), Past changes still reachable.
- Two open edit drafts for the same dish already exist: Edit reopens the most recently saved one.
- A draft with a missing or odd `stepStatuses`: shows "0 of 3 steps done", no crash.
- Double click on a card action or on Edit does not create a second draft (existing `useItemAction` lock still applies).

---

### Task 1: Pure helpers

**Files:**
- Create: `src/workspace/pendingChanges.js`
- Test: `test/pendingChanges.test.js`

**Interfaces:**
- Produces:
  - `stepProgress(draft: {stepStatuses?: object}): { done: number, total: 3, complete: boolean }` counts `details`, `photos`, `selling` equal to `"COMPLETE"`.
  - `changeKind(purpose: "NEW"|"AMEND"|undefined, changes: string[]|null): "new"|"price"|"photo"|"edit"` where `changes` is the output of `changesFrom` in `reviewSummary.js` (null when unknown). `"new"` when purpose is not `"AMEND"`; `"price"` when `changes` is non-empty and every line contains `" price: "`; `"photo"` when non-empty and every line starts with `"Photos"`; otherwise (empty, mixed or null) `"edit"`.
  - `kindTitle(kind, itemName: string): string` → `"Price change · Egg Dum Biryani"`, `"New dish · …"`, `"Photo change · …"`, `"Edit · …"`; blank name becomes `"Untitled item"`.
  - `cardState(draft, { canPublish: boolean }): { label: string, action: "publish"|"open"|"view", actionLabel: string }` per spec table: canPublish+complete → `"Ready to publish"`, `"publish"`, `"Review and publish"`; canPublish+incomplete → `"Still being prepared"`, `"open"`, `"Open draft"`; !canPublish+complete → `"Waiting for the Owner to publish"`, `"view"`, `"View"`; !canPublish+incomplete → `"Not finished yet"`, `"open"`, `"Continue editing"`.
  - `splitDrafts(items): { pending: item[], past: item[] }` by `status === "DRAFT"` vs `"FINALIZED"`; other statuses are dropped; each list sorted by `updatedAt` newest first.

- [ ] **Step 1: Write failing tests** in `test/pendingChanges.test.js` asserting each bullet above with the spec's exact strings (e.g. `cardState({stepStatuses:{details:"COMPLETE",photos:"COMPLETE",selling:"COMPLETE"}},{canPublish:false}).label === "Waiting for the Owner to publish"`; `stepProgress({}).done === 0`; `kindTitle("price","")` → `"Price change · Untitled item"`; `splitDrafts` ordering).
- [ ] **Step 2: Run** `npm test` → new tests FAIL (module missing).
- [ ] **Step 3: Implement** the five exports as pure functions in `src/workspace/pendingChanges.js`.
- [ ] **Step 4: Run** `npm test` → all pass (88 + new).

### Task 2: PendingChanges component

**Files:**
- Create: `src/workspace/PendingChangesList.jsx`
- Modify: `src/workspace/vendor-portal.css` (append card styles; reuse `.portal-record`, `.portal-chip`, tone colours from `ItemHistory`/`review-*` styles)

**Interfaces:**
- Consumes: `itemApi.read(storeId, draftId)` (full draft: `purpose`, `targetItemId`, `variants`, `details`, `gallery`), `catalogApi.read(storeId, itemId)`, `changesFrom(draft, current)` from `reviewSummary.js`, `orderTime` from `vendorCommerce.js`, Task 1 helpers.
- Produces: `export function PendingChanges({ storeId, drafts, canPublish, onOpen(draftId), onPublish(draftId) })` renders `drafts` (already filtered to `status === "DRAFT"`) as cards, heading `"{n} changes waiting"` (singular `"1 change waiting"`), empty state `"Nothing is waiting."`. `export function PastChanges({ drafts, onPublished(itemId) })` renders a collapsed `<details><summary>Past changes</summary>` list (name, `orderTime(updatedAt)`, button `"View catalog item"` when `resultItemId`).

- [ ] **Step 1: Implement `PendingChanges`.** Per card, a `useKind(storeId, draft)` hook reads the draft once (cache in a module-level `Map` keyed `"{id}:{version}"`), and for `purpose === "AMEND"` also reads `catalogApi.read(storeId, targetItemId)` and computes `changeKind(purpose, changesFrom(full, current))`; any failure resolves to `"edit"`. Card shows `kindTitle`, `"{done} of 3 steps done"`, `"Saved {orderTime(updatedAt)}"`, the `cardState` label as a chip, and one button: `"publish"` → `onPublish(id)`, otherwise `onOpen(id)`.
- [ ] **Step 2: Implement `PastChanges`** as specified; closed by default.
- [ ] **Step 3: Verify** `npm run build` succeeds (UI verified in Task 3).

### Task 3: Wire into the Catalog area

**Files:**
- Modify: `src/workspace/ItemsPage.jsx`

**Interfaces:**
- Consumes: `PendingChanges`, `PastChanges` (Task 2), `splitDrafts` (Task 1), `itemApi.list`, existing `onOpen(id)`, `onPublished(itemId)`.

- [ ] **Step 1:** In `ItemsList`, load the drafts with `itemApi.list(storeId, { page: 0, status: "", q: "" })` (replace the status filter and search form; keep the "New item" button and `start()` logic and its retry text). Render `<PendingChanges drafts={pending} canPublish={configuration.canPublish} onOpen={onOpen} onPublish={id => onOpen(id, undefined, "review")}/>` then `<PastChanges drafts={past} onPublished={onPublished}/>`. Keep paging via `ItemPager` when `totalPages > 1`.
- [ ] **Step 2:** `openDraft(id, resultItemId, step)` already navigates to `items`; extend it to pass `step` as `itemStep` via `navigate("items", storeId, id, step)` so "Review and publish" lands on the Review step.
- [ ] **Step 3:** Rename the tab label `drafts: "Drafts"` to `"Pending changes"`; add a banner at the top of the Catalog tab (`mode === "catalog"`, no `itemId`) when `pendingCount > 0`: `"{n} changes waiting"` with a button `"See changes"` calling `changeView("drafts")`. Get `pendingCount` from a small `useResource(() => itemApi.list(storeId, {status: "DRAFT"}))` using `totalElements ?? items.length`.
- [ ] **Step 4: Verify** with `npm test`, `npm run build`, rebuild the portal, then in the browser (Manager login, shop Kolkata Arsalan): Catalog tab shows the banner; Pending changes lists the two Egg drafts as "Waiting for the Owner to publish" with kind titles; Past changes is collapsed and contains the finalized entries.

### Task 4: Reuse the open edit draft

**Files:**
- Modify: `src/workspace/CatalogOperations.jsx` (function `editItem` in `PublishedItem`)

**Interfaces:**
- Consumes: `itemApi.list(storeId, {status:"DRAFT"})`, `itemApi.read(storeId, id)` (fields `purpose`, `targetItemId`).
- Produces: `findOpenEdit(storeId: string, itemId: string): Promise<string|number|null>`, defined in `CatalogOperations.jsx` (it does I/O, so not in the pure helpers). Returns the id of the most recently saved DRAFT with `purpose === "AMEND"` and `targetItemId === itemId`, else null.

- [ ] **Step 1:** In `editItem`, before `catalogApi.command(.../amendments)`, `await findOpenEdit`; if an id is returned call `onDraft(id, destination.current)` and return without creating. Failures of the lookup fall through to the existing create path.
- [ ] **Step 2: Verify** in the browser: pressing **Change price** on Egg Dum Biryani opens draft 977 (no new draft appears in `itemApi.list`); pressing it twice still shows one draft.

### Task 5: Shop overview pointer

**Files:**
- Modify: `src/workspace/ShopPage.jsx`, `src/workspace/Workspace.jsx` only if needed to pass `navigate`.

- [ ] **Step 1:** On Shop overview add one line card under the facts when the shop has pending changes (same `itemApi.list` count): `"{n} changes waiting"` with button `"Open catalog"` → `onPortal("items")`. Hide when the catalog API returns an error or zero.
- [ ] **Step 2: Verify** in the browser; then run `npm test` and `npm run build` and rebuild the portal. Report what was and was not checked.

## Self-review notes

Spec coverage: inbox + kind titles (T1, T2), Owner vs Manager wording (T1 `cardState`, T3), past changes (T2, T3), duplicate-edit reuse (T4), Shop overview and Catalog pointers (T3, T5). Phase 2 items (names, Discard, SMS) are intentionally out of scope.
