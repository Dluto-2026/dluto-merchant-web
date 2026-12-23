# Merchant test dashboard — agent guide

## Start here

Read [IMPLEMENTATION-AND-TEST-PLAN.md](IMPLEMENTATION-AND-TEST-PLAN.md), especially the current catalog delivery and follow-up review evidence at the end, then [README.md](README.md). The paired backend handoff is [ENGINEERING-HANDOFF.md](../dluto-backend/docs/ENGINEERING-HANDOFF.md); backend requirements §16 and §17.24.24 define current shop/catalog contracts. Keep these maintained files aligned; do not create a second frontend requirements file.

At the 2026-11-06 handoff this repository is on `main`, HEAD `019453340ae27cdbb36280b768ccfc7e52b17c7c`, with substantial **uncommitted and untracked** implementation. The sibling backend also has uncommitted/untracked delivery. Inspect/preserve both working trees; a fresh checkout of either HEAD alone is incomplete.

## Purpose and implemented state

This React/Vite website tests real registration and OWNER/MANAGER/ADMIN shop APIs and the new catalog/inventory contracts for a future app. Favor complete data/forms, actual requests/responses, role/error/recovery behavior and reproducible tests. Reuse simple controls; visual redesign is outside the current purpose.

Implemented catalog areas: draft details/type/disclosures/choices/pack/photo forms, source review/OWNER finalization, operational item/variant/option availability, stock commands/ledger, amendments and customer preview. Four item tabs separate drafts, catalog, stock and customer reads. API inspection is opt-in and scoped; general registration activity remains metadata-only.

Backend catalog-service is a library in the existing runner, not a separate server. New item finalization creates DISABLED state and new zero stock. Enabling, stock and content changes are separate commands. Ratings, orders/checkout/reservations and address-serviceability completion remain gated/deferred. Merchant-profile metadata is deferred to a future merchant model, not shops. Preserve the original OWNER-only masked Bank setup.

## Source map

| Concern | Owning files |
|---|---|
| Login/registration | `src/main.jsx`, `src/steps.jsx`; transport/session `src/api.js`; public URL setup `src/config.js` |
| Shops/team/admin | `src/workspace/Workspace.jsx`, `ShopPage.jsx`, `HoursEditor.jsx`, `TeamPage.jsx`, `AdminPage.jsx`, `AdminShopsPage.jsx`, `ReviewPage.jsx`, `api.js` |
| Draft list/editor/media | `ItemsPage.jsx`, `ItemEditor.jsx`, `CatalogContentEditor.jsx`, `ItemSellingEditor.jsx`, `ItemPhotos.jsx`, `itemsApi.js`, existing `itemAction.js` |
| Catalog/stock/customer | `CatalogOperations.jsx`, `catalogApi.js`, `CatalogCommandStatus.jsx` |
| Recovery/access | `catalogCommand.js`, `catalogPending.js`, `itemAccess.js`, `catalogNumbers.js` |
| API inspector | `catalogInspection.js`, `CatalogInspector.jsx`; transport observer in `src/api.js` |
| Regression tests | `test/apiInspection.test.js`, `catalogPending.test.js`, `itemAccess.test.js`, `catalogInspection.test.js`, `catalogNumbers.test.js` |

Names without a full directory in the table are under `src/workspace/`.

## Contracts and safeguards to preserve

- Derive roles/edit/publication/policy capabilities from backend responses and current membership. OWNER finalizes/applies/archives/changes pool policy; both OWNER and assigned MANAGER can prepare drafts and use permitted operational commands. UI checks do not replace backend authorization.
- Keep generated-code OTP authentication and session rotation; no fixed-code bypass. SessionStorage is this test client's current storage; sign-in generations reject stale request/refresh completions across logout/account replacement. Same-session refresh remains shared.
- Send exact integer paise/stock/pack values and reject unsafe JavaScript integers. Draft expectedVersion, item operation version, contentVersion and pool version have different meanings. Never silently substitute a version after 409.
- Retain the same idempotency key and exact body for an unconfirmed retry. An unknown result blocks another store mutation until its matching recorded receipt is found. Do not infer success from a balance; null/UNRESOLVED is not a receipt.
- Minimal account/store recovery markers persist in sessionStorage; exact retry input stays in memory. A late completion may remove only its own request-key marker. Account/access loss clears scoped state. A resource-level 403/404 requires a same-store access check before treating it as revocation; an unavailable check does not establish lost membership.
- Preserve unsaved-input warnings, source-version handling, cross-store/account stale-response fencing and private Blob cleanup. Current applied content is distinct from a proposed amendment and historical receipt.
- Inspect only opt-in bounded same-store item/catalog/stock payloads. Redact exports; exclude auth/OTP/financial data and raw files/private storage references. Binary/multipart metadata differs from JSON responses. Never commit runtime captures, codes or credentials.
- Keep all business fields in typed bounded forms; no unrestricted JSON editor to bypass validation. Preserve schema-3 facts when saving older detail/selling sections. Use backend taxonomy/type/choice configuration, not invented reference data.

## Docker-only development and UAT

Run this frontend as the `vendor` service in the sibling `dluto-backend/docker-compose.local.yml` stack. This portal and the customer web proxy `/api/` to the same `dluto-backend-local:8081` container. All application and test data uses the shared Docker PostgreSQL database `gisdb` through that API. Use scoped test records there. Do not run host-side Vite servers, standalone preview stacks, mock backends, in-memory data stores, or separate databases for development or UAT flows.

After a frontend change, run `docker compose -f ../dluto-backend/docker-compose.local.yml up -d --build --no-deps vendor` from this directory and verify the running web app and API proxy at `http://localhost:5173`. Restart the affected Docker service for runtime changes that require a reload. Keep shared database and storage volumes intact.

Latest review: **27 Node tests and production build passed** on 2026-11-06; paired backend **345 tests** passed. The five review fixes include session fencing, exact marker cleanup, resource/access distinction, amendment replay and retained inactive pools. Historical isolated OWNER/MANAGER browser acceptance predates those five fixes. Next acceptance should repeat the signed-in flow/recovery interleavings with scoped records and objects in the shared Docker stack, then representative multi-store/failure/load scenarios. Builds/helper tests do not establish exhaustive browser or production acceptance.

The prior isolated acceptance servers were stopped, temporary OTP capture removed and the task's sleep hold released. Do not assume a currently open browser proves the reviewed backend is running. Feature gates remain backend-owned/default-off in the original local environment; no frontend bypass. Update the existing plan with actual commands/results and remaining limits after behavior changes.
