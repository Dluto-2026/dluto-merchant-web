# Merchant test dashboard — requirements and implementation plan

**Current entry point — 2026-11-06:** [Catalog and inventory test-dashboard requirements](#catalog-and-inventory-test-dashboard--active-plan-2026-11-06) below align with [backend requirements section 17.24](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#1724-current-item-storage-design-and-phased-implementation--2026-11-06) and [Confluence last synchronized version 27, section 6](https://dlutotech.atlassian.net/wiki/pages/58589185). This website is a functional test client for the future app: prioritize complete data entry, real APIs, visible requests/responses and reproducible OWNER/MANAGER workflows. Reuse simple forms/tables; visual redesign is outside scope. Catalog-service is an integrated backend library with operational APIs now implemented; existing draft/photo/selling routes remain compatible. W0–W6 controls are implemented; the delivery and follow-up review evidence below record automated and isolated browser checks, with full rollout/load acceptance still explicit.

**Successor-agent handoff:** read [AGENTS.md](AGENTS.md) and the paired [backend engineering handoff](../dluto-backend/docs/ENGINEERING-HANDOFF.md) for source ownership, decisions, commands, five fixed bugs and next acceptance work. This file remains the single frontend requirements/plan. Preserve both working trees, including untracked files. Older no-JUnit/draft-only environment checkpoints below are historical; full backend tests were authorized on 2026-11-03, and the latest review has 345 backend/27 frontend passing tests. No fresh browser run followed that review.

This is the existing maintained frontend requirements/plan file; do not introduce a duplicate requirements document. Earlier checkpoints below remain historical evidence. The active plan overrides their future phase numbering, coupled pack/stock assumptions and merchant-only catalog ownership; shop/profile deferral and real authentication remain unchanged.

## Operational shop delivery and deferred merchant profile

**Scope — 2026-11-02:** Confluence sections 4–5 plus the user's explicit clarification: merchant profile metadata belongs to a future merchant table, not shops. [Backend requirements section 16](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#16-onboarding-to-shop-delivery-plan) owns exact schema/migrations. No merchant table or profile persistence is introduced now.

## Implemented frontend scope

- Keep registration/save/resume/contact verification/uploads/review and approval-to-shop navigation, vendorAppId and configuration-driven categories.
- Shop overview consumes typed-row-derived weekday hours, scheduleConfigured and current timezone/availability. Neither hours JSON nor the schedule flag is persisted on shops.
- OWNER/MANAGER hours and explicit close/reopen use expectedVersion and reason; status takes precedence over hours. Admin activation/suspension and zones remain separate.
- Team and phone-bound invitations retain current permissions. The existing OWNER masked Bank setup reads the original financial-profile endpoint backed by onboarding evidence; managers are denied.
- Remove the new approved merchant profile/document view, its API calls/capability and admin profile recovery controls. Those belong with the later merchant-model work. No dead buttons or simulated success.

## Paired plan and exit gates

| Phase | Required delivery and evidence |
|---|---|
| Operational schema | 14 shops columns with updated_at/version/timezone; created_by/updated_by/created_at removed only from shops, no profile_*, JSONB hours or schedule flag; typed interval table only. Backup and appended migrations; preserve actual actors/zone/status/hours. |
| Merchant deferral | Remove private profile/storage/recovery routes and frontend consumers. Preserve original onboarding evidence and existing masked financial endpoint. Do not create a merchant table yet. |
| Hours/closure | Save/reload typed rows, closed days/split shifts, strict boundaries; CLOSE survives reload; off-hours reopening stays unavailable; stale versions and suspension cannot be bypassed. |
| Fresh approval | Actual completed onboarding/review creates exactly one shop, OWNER and typed week transactionally, with unchanged membership audit fields. No extra enriched-profile write/pointer. Replay reuses shop. |
| Extended acceptance | Two shops, manager/unrelated access denial, revocation, stale/race/failure/restart checks. Record observed UI/API/DB/S3 results separately from builds. |

## Browser behavior

Use backend capabilities and current authorization. Clear previous shop private/error/Blob state and ignore stale async results. Prevent concurrent duplicate submits. Conflicts require deliberate reload/retry. The existing general API activity panel contains only method/path/status/timing, never tokens/OTPs/private payloads. The separately planned catalog inspector below adds opt-in, scoped request/response inspection for item/stock APIs. Preserve OWNER-only financial masking and existing file/review protections.

Public hours PATCH /api/v1/merchant/shops/{id}/operations retains {expectedVersion,operatingHours}. Close/reopen POSTs accept {expectedVersion,reason}. Owner masked financial GET remains /shops/{id}/financial-profile. New merchant-profile and admin profile-backfill/rebuild routes are withdrawn until the merchant model is designed.

## Evidence and pending checks

Paired backend base a252c2e / frontend base 0194533 plus working-tree changes; no remote deployment. Before this correction, hours/close/reload/reopen passed with versions 9/10/11 after schema alignment. These checks did not complete merchant-profile acceptance and no longer imply profile features are shipped.

Current checks: frontend production build, backend package without JUnit, 10 operational mapper/boundary checks, and 12 Hibernate/repository checks against reduced shop schema. Profile-removal migration applies to an isolated snapshot; a populated-reference fixture halts it with all five columns/data preserved. All 53 changesets apply to a fresh DB and replay runs zero. That checkpoint had 17 shops columns. The latest change now has exactly 14, removing created_by/updated_by/created_at only from shops and retaining updated_at/version; ACTIVE/version 11/current intervals remain. Running OpenAPI confirms four deferred routes are absent and operational/original financial routes remain. See backend section 16 for evidence.

Application 21 remains a draft needing real details/contact verification/documents/submission. Use http://localhost:5173 with the configured allowlist. User-authorized temporary OTP capture was removed; normal OTP behavior is restored. Historical application 19's old S3 objects are missing, so its original bank/evidence reads may return a storage error. Do not invent private evidence.

Preserve unrelated workspace changes. No JUnit runs/new testing framework or remote deployment for this workflow. Future merchant table/profile design is explicitly deferred.

## Item onboarding — draft frontend implementation (2026-11-02)

Full backend schema/contracts/transactions and acceptance plan: [backend section 17](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#17-store-item-onboarding-photos-and-inventory--implementation-plan), based on Confluence v21 section 6. Backend phase 1 now provides configuration, start/replay, list/resume, details save and history under /api/v1/merchant/stores/{storeId}. It remains disabled by default. The first-slice item UI now covers list/start/resume/details/history. Phase-2 photos/selling draft delivery is recorded below; finalization and stock commands remain pending. Existing shop/merchant-profile deferral decisions remain unchanged.

- Add a capability/configuration-gated Items entry for the selected store (existing shop UUID). Use storeId only in the new item contracts; preserve current shopId APIs.
- Start/resume details → photos → selling/stock setup → OWNER review/finalize. Save/Next/upload results commit versioned draft revisions; warn before losing unsaved edits. No live item/image-collection/variant/pool row exists during editing.
- Use server-reserved IDs and backend rules/categories/units/bounds. Managers can prepare but cannot finalize. Photo processing is durable/real; browser cannot set READY, object references or prices during finalize.
- Preview/reorder/cover uses stable photo IDs; private/failed/pending media never silently publishes. Clear previews and ignore stale results on store switch.
- Exact retry/lost response restores one persisted final result and its IDs. Existing same-store pool quantities stay unchanged; a new tracked pool starts at zero.
- Separate receive/count/waste screen records explicit physical stock with reason, expectedVersion and a replay key retained for retries. No draft stock receipt, fake order/payment or automatic activation.
- Ship each screen only after its reviewed backend/OpenAPI phase. Run two-store OWNER/MANAGER/revocation, stale version, photo failure/late result, finalize rollback/replay and stock duplicate-submit checks from section 17.14.

Phase-1 details/routes/permissions are fixed in backend section 17.16. Remaining operational schema, photo/variant limits, worker actor policy and fixed-pack weight basis retain their phase-2/3/4 review checkpoints. Do not build against old section-15 operational-item-first routes or add a generic form framework. The draft list/editor/history screens are implemented using the existing session and API client. Backend draft details currently accept name, description and categoryId only; unsupported/server-owned fields are rejected. Use Idempotency-Key and expectedVersion on details saves; IDs come from the start/resume response. Shop schema now retains updated_at/version and removes created_by, updated_by and created_at only from shops.

## Phase-1 delivery checkpoint — item draft frontend

Plan: (1) store-scoped Items entry and URL-resumable list/editor; (2) typed name/description/category draft saves plus safe history; (3) preserved create/save request keys, uncertain-response recovery, unsaved-navigation warning and stale-version/access handling; (4) production build and actual authenticated browser/API/PostgreSQL/S3 checks; (5) record results and restore the local item gate to its original setting after testing. No backend source/schema changes are planned.

Only phase-1 endpoints are wired. Photos, selling options and publication are labelled coming later and have no fake controls or success states. Categories are supplied by the backend, with an explicit empty-category message and incomplete-details saving. The application database will not receive invented taxonomy. Local testing temporarily enables the existing item gate and uses the current legitimate signed-in store member.

### Implementation and validation status

Implemented: gated Items entry; store-scoped, URL-resumable list/editor; meaningful-action search/status and correct totalPages pagination; typed nullable details only; empty/inactive-category handling; safe history; per-account/store pending create key; exact save-key/body retention after uncertain results; explicit conflict reload; unsaved leave/reload guards; denied-access clearing and late-response isolation by component/store scope. Workspace identity keys now use the actual auth DTO user.userId so account changes unmount old workspace data. Existing shop/hours/team/financial and merchant registration routes remain.

Build and focused adapter/navigation checks pass. Actual signed-in local OWNER browser verified disabled entry/direct link; enabled shop Items entry; empty list; create application 1/version 1; typed details save to version 2; safe history; reload/resume with identical values; search hit/miss and DRAFT filter; single-page pagination boundaries; missing draft 404 clears form/history. The native unsaved warning fired. After the user authorized discarding the unsaved test details, reload recovered the existing draft and testing continued. Cancel/accept/reload listener cleanup is covered by the standalone navigation check; native dialog cancellation was not independently verified in the browser.

A deliberate local backend outage during a second save produced an unconfirmed-result notice, disabled editing and enabled Retry save. DB stayed version 2/two revisions during failure. Restarting the same backend and retrying committed exactly version 3/three revisions, restored editing and showed the saved state. This checks outage retry; it does not claim a browser simulation of an already-committed response being lost. Exact-replay/concurrency domain checks are recorded in backend section 17.17.

PostgreSQL and actual S3 verify all three immutable AES256 objects, exact hashes and previous-URI history, stable reserved item/image IDs and saved typed details. Only two details mutations were accepted. No categories or operational item/image/variant/section/pool records were created. Shop remains ACTIVE/version 11 with its original two intervals and 14-column schema. Retain the clearly labelled LOCAL TEST draft 1 for review; it is not published. Proof screenshot: /tmp/dluto-item-ui/item-draft-saved.png. Validation scripts/logs are in /tmp/dluto-item-ui.

The local item gate is restored to false after testing, matching its original setting; the unchanged backend is restarted to load it. Item entry remains hidden while disabled, and direct links show unavailable. Application 21 is restored in the browser. No backend Java/SQL migration edits, auth/OTP bypass, JUnit, new testing framework, commit or deployment were introduced by this frontend delivery.

Remaining acceptance: legitimate MANAGER and two-store UI runs, real revocation/suspension races, live stale-version UI with a second authenticated editor, accepted-response-loss and browser back/cancel coverage beyond the observed warning/standalone guard checks. These remain distinct from the completed OWNER draft happy path and outage retry. Reviewed taxonomy, photo/selling/section/pool draft work, operational finalization, inventory and publication UI await their backend phases.


## Historical delivery checkpoint — phase-2 draft photos and selling setup

Backend contracts and decisions: section 17.19 of the maintained requirements. The frontend now uses the reviewed phase-2 OpenAPI endpoints for variant add/edit/remove; manual availability or a new homogeneous COUNT/GRAM pool with explicit per-pack consumption; optional new store section; private JPEG/PNG upload; photo ordering, READY-only cover, removal, recheck and protected sanitized previews. Existing operational section/pool selection waits for phase-3 tables. Finalization/publication and receive/count/waste controls remain unavailable.

The server owns all IDs and storage/scan/lease state. The editor uses supplied units/limits, integer paise with exact decimal conversion, saved versions and stable URLs. Only one unsaved form is active. Failed uncertain writes retain the exact body/key/File and freeze other writes; Retry same request resolves them. Scoped denials clear item state. Photo polling skips pending commands; private preview Blob URLs are revoked on unmount/scope changes. No original preview, public object URL, fake scan success or stock amount is accepted.

Observed local OWNER run: existing schema-1 draft 1/v3 resumed unchanged; 500g option at ₹49.50 saved v4; new GRAM pool and section v5; synthetic PNG pending scan v6; controlled backend outage and exact photo recheck retry v7; second synthetic upload v8; reorder v9; removal v10; full page reload/resume; 49.501 rejected before a write; exact ₹49.51 edit v11. Same variant identity and reserved item/collection identities remain. Backend verifies all 11 encrypted immutable S3 revisions and previous-reference/hash chain plus both historical private sources. The retained gallery has one PENDING_SCAN photo; nothing is finalized, published or added to stock.

Build and standalone frontend adapter, navigation and exact-money checks pass. Backend package/lint, upgrade/fresh/replay migrations (56 total), 50 regression checks, 115 phase-2 service/image/worker checks and 13 strict Jackson integer/enum checks pass without JUnit. The isolated clean-result fixture tests actual rendition/state behavior but is not live malware-engine acceptance; production always uses real trusted GuardDuty tags. Main local item gate is restored to its original false value after testing, photo worker stays false, and application 21 is preserved. No auth/OTP bypass, commit or deployment. Artifacts: /tmp/dluto-phase2/selling-saved.png, photos-saved.png, main-persistence-results.txt and validation logs.

Pending live acceptance: real GuardDuty clean/threat/error results and production tag-writer restrictions; legitimate two-store/MANAGER UI plus revocation/suspension/second-editor races; already-committed response-loss and native dialog cancel checks. Phase-3 finalization/operational schema and phase-4 stock ledger remain separate implementation packages.

## Catalog and inventory test dashboard — active plan 2026-11-06

### 1. Purpose, baseline and contract authority

This website exercises merchant item workflows while the backend is developed. OWNER and active assigned MANAGER must be able to enter every supported business field, inspect saved/current data, execute every permitted delivered action and examine its actual HTTP request/response. Use ordinary labelled inputs, tables, previews, buttons and expandable JSON. Do not spend implementation effort on branding, animation, a design system, a dashboard redesign or a new router/state/form framework.

Backend [17.24](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#1724-current-item-storage-design-and-phased-implementation--2026-11-06) owns schema, validation, transactions and phase gates; 17.24.15 owns the API worklist and 17.24.22 owns the catalog-service boundary. Runner OpenAPI and implemented request/response records own exact wire names, types, enum values, status codes and nullability. Internal Maven/package names do not change public paths. Treat future shapes below as contract requirements to freeze with backend P0.2, not endpoints or fields already accepted by the server.

Source inspected: src/api.js, workspace/itemsApi.js, ItemsPage, ItemEditor, ItemSellingEditor, ItemPhotos, itemAction/itemValues and shared navigation. Implemented now: configuration, draft list/start/read/details/history, variants, selling setup and photo actions. Missing: schema-3 forms, operational finalization/result, published item management, stock ledger/actions, amendments/modifiers, customer projection verification and request/response inspection. The catalog module currently has build wiring only. Do not show a planned action as working, create mock success or turn a 404 into an empty successful result.

### 2. Identity and role behavior

Reuse existing login, refresh, My shops and store membership. A merchant is the business user; OWNER/MANAGER are permissions on the selected store, not alternate login modes. Show the current store, member capability, draft ID/version and operational item/content versions where applicable. Use real separate sessions for role tests. ADMIN alone is not an item owner/manager and gains no seller edit permission.

| Action | OWNER | Active assigned MANAGER |
|---|---|---|
| List/read current store drafts/items and authorized stock/history | Yes | Yes |
| Prepare/save draft details, photos, variants, prices and later choices | Yes | Yes |
| Prepare an amendment | Yes | Yes |
| Finalize CREATE / apply AMEND content and prices | Yes | No |
| Enable/disable item; pause/resume variant or modifier option | Yes | Yes |
| Receive/count/waste stock with reason | Yes | Yes |
| Change pool buffer/threshold/active policy; archive item | Yes | No |
| Manage team or read bank/KYC | Existing separate OWNER rules | No |

Drive controls from server capabilities and current state; the matrix is the target, not a browser authorization substitute. Show why an action is unavailable. Revoked access, 403/404 or account/store changes clear affected forms, pending payloads and scoped inspector data, revoke Blob URLs and ignore late responses. Minimal unresolved-command markers follow the separately scoped recovery rule below. A suspended store with continuing read permission is different: show authorized saved data and unsaved input read-only, disable writes/retries and re-read capabilities/state before any later command. A stale-version conflict preserves input only while access remains authorized. Do not let an unsaved-changes warning retain revoked data or infer authorization from the draft creator/global role.

### 3. Functional screens and complete business data

Keep Drafts and Operational items separate. Finalized is a source workflow state; DISABLED/ENABLED/ARCHIVED are operational item states. Display saved values, current server versions, readiness reasons and actual action results. Raw JSON supplements usable fields; do not make a generic JSON editor the only way to enter supported item data.

| Screen | Required fields and behavior when its backend phase is delivered |
|---|---|
| Store context/configuration | Store ID/name/status, current capabilities, supported request/detail versions, units, currency, categories and limits. Handle missing/inactive taxonomy without inserting invented categories. |
| Draft list/history | Search/status/page totals, name, source ID/version/status, progress and result item ID when present. Start/resume/read-only finalized source; paginate history. |
| Item details | Name, description, product/detail type and schema version; typed applicable product facts; dietary/allergen declaration status and codes; primary/additional platform categories; optional store-local section. Platform taxonomy is read-only to seller roles. |
| Product facts | Expose all fields in each backend-supported detail contract: e.g. ingredients/nutrition/storage/preparation or meat cut/processing/piece-range/servings where defined. Do not invent safety facts or turn UNKNOWN into a negative claim. Unsupported types stay gated. Show bounded saved JSON as well as fields. |
| Variants/pricing | Stable ID/SKU when returned, label/order, pack quantity/unit/count, whole-pack price in minor units, optional declared MRP/currency, quantity limits and validated variant attributes. Distinguish content changes from temporary operational pauses. |
| Selling/stock setup | MANUAL/TRACKED, exact physical basis and explicit COUNT/GRAM pool consumption. Phase 1 stages NEW definitions only; phase 2 adds authorized EXISTING section/pool selection after operational tables and bounded lookup APIs ship. No query to an absent table and no opening-stock input in a draft. |
| Photos | Bounded JPEG/PNG upload, actual processing/failure states, stable photo IDs, order/cover/remove/recheck and protected sanitized preview. Show missing/not-ready evidence; no browser-set READY, source pointer, scanner result or public original. |
| Review/finalize | Consolidated saved source with missing readiness fields/media. OWNER submits expected source version/key. Show one persisted DISABLED item/result, zero balance for a newly created pool, and a link to its operational detail. Finalize does not enable or receive stock. |
| Operational list/detail | Search/filter/page using supported server contracts, current content/gallery/categories/section/variants/choices, item version/contentVersion, lifecycle, variant/option pause and stock-derived readiness. Separate enabled status from currently available/stocked/open. |
| Availability/history | Explicit enable/disable/archive and variant/option pause/resume, reason/deadline as defined; current version and safe paged event receipts. Archived/retired identities cannot be silently reused. |
| Inventory | Pool ID/name/basis/base unit/active/version, on-hand/reserved/buffer/threshold/available quantity, referencing variants/options and paged immutable movements. Receive, absolute count, waste and OWNER policy use separate forms. Never edit the balance through a generic item form. |
| Amendments/choices | Current accepted content alongside a proposed CREATE/AMEND draft, target/base content version, stable IDs; group name/min-max/order/active and option name/price/currency/max/default quantity/order/stock association. OWNER applies; keep current status/pauses/stock intact. New choices/variants follow backend pause/retirement rules. |
| Customer-read check | Read-only comparison with the safe customer catalog response after backend phase 6, including visibility, prices/pack/media and availability reasons. It uses the real public/customer adapter; it does not expose merchant DTOs or simulate checkout. |

Use separate exact values for packaging and stock consumption. A 500 ml × 4 pack may consume 4 COUNT pouches; a 500 g × 2 pack may consume 1,000 GRAM. Current schema-1/2 UI couples COUNT/GRAM units and lacks pack_count/MILLILITRE; update it only with the versioned backend contract. Use exact integer money/quantity conversion and validated ranges; reject extra decimals, coercion, overflow and invalid quantities before sending. A new item/pool version may be 0; never use a truthiness test that treats it as missing. Keep opaque IDs unchanged and settle BIGINT wire precision in the contract ledger.

Do not expose persistence-only audit/source/scanner columns as writable form inputs. All supported authorized business response fields remain inspectable. Shop schema and deferred merchant-profile work are unaffected. Reviews/ratings remain separate gated phases; do not add a seller-controlled rating editor or fake customer reviews.

### 4. API inventory — source-implemented contracts

Let B = `/api/v1/merchant/stores/{storeId}` and D = `B/item-onboarding/{id}`. The table is grounded in current controllers/records, not old proposed section-15 routes. All existing mutation keys are sent in `Idempotency-Key`; actor/store ownership and reserved IDs are server-controlled. JSON mutations below return the full authorized Draft unless otherwise stated.

| Method/path | Current request | Current response / behavior |
|---|---|---|
| GET `B/item-configuration` | No body | Configuration: categories, canEdit, maxDraftBytes, availableSteps, units, currency, limits |
| GET `B/item-onboarding` | Query q/status/page | PageResult of Summary; server page/size/totalElements/totalPages |
| POST `B/item-onboarding` | `{}` plus key | Draft; 201 new, 200 exact start replay |
| GET `D` | No body | Saved Draft with current version |
| PATCH `D/details` | expectedVersion; details {name, description, categoryId}; key | Draft; current details do not accept proposed v3 fields |
| GET `D/history` | Query page | PageResult of History {id, revision, operation, actorId, createdAt}; no private source pointers |
| POST `D/variants` | expectedVersion; variant {label, unit, packQuantity, priceMinor, currency, consumption}; key | Draft containing server-allocated variant ID |
| PATCH `D/variants/{variantId}` | Same SaveVariant body/key | Draft with stable edited variant identity |
| DELETE `D/variants/{variantId}` | {expectedVersion}; key | Draft after removing that draft variant |
| PATCH `D/selling-setup` | expectedVersion, mode, manualAvailable, poolName, poolUnit, physicalBasis, sectionName; key | Draft with staged selling/newPool/section; no stock receipt |
| POST `D/photos` | Multipart expectedVersion and file; key | Draft with actual asynchronous photo status; browser generates multipart boundary |
| PUT `D/photos/order` | expectedVersion, orderedPhotoIds, coverPhotoId; key | Draft with accepted order/cover |
| DELETE `D/photos/{photoId}` | {expectedVersion}; key | Draft with photo removed |
| POST `D/photos/{photoId}/retry` | {expectedVersion}; key | Draft with accepted recheck state |
| GET `D/photos/{photoId}/preview` | Query rendition=thumbnail or detail | Authorized image/jpeg binary for a ready sanitized rendition; not JSON or original |

Current Draft fields: id, storeId, status, version, itemId, itemImageId, details, stepStatuses, variants, selling, section, gallery, processingPending. Nested details: name/description/categoryId. Variant: id/label/unit/packQuantity/priceMinor/currency/consumption. Selling: mode/manualAvailable/newPool {id,name,unit,physicalBasis}. Section: id/name. Gallery: coverPhotoId/photos; photo: id/filename/status/width/height/failure. Current Summary fields: id/storeId/status/itemName/categoryId/stepStatuses/version/updatedAt/resultItemId. Categories contain id/code/parentId/name/displayOrder. Limits contain maxVariants/maxQuantity/maxPriceMinor/maxPhotos/maxPhotoBytes/maxGalleryBytes/minPhotoEdge/maxPhotoEdge/maxPhotoPixels. Keep missing/null/empty distinct according to actual DTOs; do not synthesize a successful state.

Current valid JSON request examples (synthetic example values; use the actual returned draft version and backend-supplied category):

```json
{"expectedVersion":2,"details":{"name":"LOCAL TEST Chicken curry","description":"Fixed prepared portion for testing","categoryId":null}}
```

```json
{"expectedVersion":3,"variant":{"label":"500 g","unit":"GRAM","packQuantity":500,"priceMinor":4950,"currency":"INR","consumption":500}}
```

```json
{"expectedVersion":4,"mode":"TRACKED","manualAvailable":true,"poolName":"LOCAL TEST prepared curry","poolUnit":"GRAM","physicalBasis":"Prepared curry in grams","sectionName":"LOCAL TEST mains"}
```

These illustrate current draft writes, not successful live test evidence or schema-3 input. categoryId=null permits incomplete draft preparation; it does not satisfy finalization. Capture actual successful/error responses from the selected test environment after implementing each slice.

### 5. API inventory — planned delivery and response requirements

These paths follow backend 17.24.15. Future JSON field names, required reason/deadline semantics, HTTP status codes and DTOs must be frozen in backend OpenAPI before wiring controls. All commands need the reviewed expected-version/key contract; not every request shares the same version domain.

| Backend phase / path | Request meaning | Required authorized response data |
|---|---|---|
| 1: existing draft/configuration APIs | Versioned details/categories/pack/stock/attributes; strict legacy adapter | Supported contract/capabilities/bounds and lossless saved new fields; no client-set source schema |
| 2: POST `D/finalize` | OWNER, expected draft version/key; server derives accepted source | Compact recorded root/source identities, resulting versions and disabled outcome; bounded created-identity references per the frozen receipt contract. Read full current item data separately; exact replay returns its original receipt |
| 2: proposed GET `D/result` | Current authorized read for a known source | Recorded completion receipt for reload recovery; not a newly calculated current graph or a MANAGER finalize action |
| 2: GET `B/items`, `B/items/{itemId}` | Supported search/status/category/section/page or reviewed cursor | Safe full merchant item projection, item/content versions, content, current readiness and capabilities; source and operational IDs clearly distinguished |
| 2: proposed GET `B/item-sections`, GET `B/stock-units` | Reviewed bounded same-store lookup filters/pagination | Authorized existing-parent identities/name/state; section ordering and pool base unit/physical basis/version. Do not deduplicate pools by name or enable selection before these reads ship |
| 3: POST `B/items/{itemId}/enable`, `/disable`, `/archive` | Expected item version, key and reason as required; archive OWNER-only | Recorded accepted lifecycle/version/event result; do not manufacture state from the clicked button |
| 3: PATCH `B/items/{itemId}/variants/{variantId}/availability` | Expected item version/key, availability and optional deadline | Recorded variant availability result/current action version; no price/pack mutation |
| 2–3: GET `B/items/{itemId}/events` | Bounded pagination and reviewed exact request-key recovery | Phase-2 CREATE receipt recovery, extended with phase-3 lifecycle events; safe command/reason/actor/time/version receipts |
| 4: existing GET `B/stock-units`, GET `B/stock-units/{poolId}/movements` | Extend the phase-2 lookup for inventory; bounded history/exact-key receipt recovery | Pool balances/policy/unit/version and immutable resulting movement receipts; no duplicate pool-list alias or ledger join per item card |
| 4: POST `B/stock-units/{poolId}/receive`, `/count`, `/waste` | Expected pool version/key/reason; positive receipt/waste or nonnegative absolute count | Movement identity, committed delta/resulting balances/pool version and exact replay result |
| 4: PATCH `B/stock-units/{poolId}/policy` | OWNER, expected pool version/key; buffer/threshold/active policy | Recorded policy/balance/version receipt; reserved remains zero in this delivery |
| 5: POST `B/items/{itemId}/amendments` | Authorized start/replay; server derives target/base content version | AMEND source ID/version, target/base content version and resumable proposed content |
| 5: POST `D/apply` | OWNER, expected amendment version/key | Committed target/content/item versions and event/result; current operational pauses/status/stock preserved |
| 5: POST/PATCH/DELETE `D/modifier-groups...` and nested `/options...` | Typed group/option input, draft version/key and server-owned identities | Saved draft definitions, selection constraints and compatible stock links |
| 5: PATCH `B/items/{itemId}/modifier-options/{optionId}/availability` | Expected item version/key and temporary availability | Recorded option pause/version/event; cannot change extra price/definition |
| 6: GET `/api/v1/catalog/stores/{storeId}/items` and `/{itemId}` | Reviewed customer/serviceability context and paging | Safe listing/detail/media/price/availability; no private source, actor, membership or pool balances |
| 7–8: reviews/optional summary | Await trusted eligibility/moderation and separately frozen APIs | Later source review and count/decimal-average projection only after their gates; no speculative write endpoints |

The proposed result/lookup/recovery contracts, standalone section-layout changes, operational ordering/edit controls and all filter/pagination fields require explicit resolution in backend P0.2. Only the read-only section/pool selection and command recovery belong to the phases listed above; no standalone section editor is implied. Do not invent routes, overload item-configuration with undeclared fields or silently filter only a returned page. No full-table CRUD dashboard, direct database/S3 editing or browser-side publication logic.

### 6. Request/response inspector and app handoff

**Foundation implemented 2026-11-06:** the opt-in Catalog API inspector now captures delivered item draft/configuration routes. Operational stock/customer routes remain TODO until delivered. Extend the inspector beside the simple item/stock screens, using the existing request wrapper. Keep the general registration/auth activity panel metadata-only. Scope capture to reviewed item/configuration/stock/customer-read routes; never turn on global body capture. This explicitly extends the historical payload-free activity requirement for authorized catalog business data only.

For every scoped logical action and actual HTTP attempt, show method, resolved API origin/path/query, timestamp/duration, current store/source/item IDs, attempt index/outcome, HTTP status, Content-Type, Idempotency-Key and a correlation header when actually supplied. Show the outgoing JSON after serialization and the authorized response JSON before view-model formatting, including errors, fieldErrors, nullable values, nested fields, all response versions, paging and capabilities. Do not reconstruct a purported request/response from form state. Show no-response network errors separately from HTTP failures and 204 empty-body responses. Mark retries and 401-refresh attempts without showing refresh traffic or token contents. Do not consume a Response stream twice; inspection must preserve JSON/blob handling and normal refresh behavior.

Allow Copy request, Copy response, sanitized curl with an `<ACCESS_TOKEN>` placeholder, and download of a selected sanitized test transcript/contract example. Copy/export runs only on explicit user action and includes environment/backend revision and contract version when known; unknown values remain unknown. Distinguish candidate examples, observed responses and redacted fields. Keep payload history bounded and in memory, clear it on logout/store/account change or access revocation, and label any truncation; do not silently treat partial JSON as a complete contract. Never persist payload capture to localStorage, analytics or a backend log collector.

Authorization, Cookie/Set-Cookie, tokens, OTPs, signing material, bank/KYC/private onboarding records, signed URLs and internal private source pointers are excluded from inspection/export. Keep business IDs/request keys visible for replay testing; they are not access credentials. Multipart capture shows expectedVersion and file field/name/type/size, not file bytes, base64 or a laptop path. Preview responses show status/content-type/byte size with the existing authorized Blob preview; binary is not JSON. No export should fetch an original/quarantine object. Inspect only the response data the API authorizes for that role.

The reusable app handoff is the API contract and tested action sequence. Maintain one endpoint ledger here: operation/method/path, auth/capability, input version, field types/nullability/units/bounds, headers, request example, actual success/error examples, response fields, pagination/version/replay rules and backend revision. Populate exact new JSON/OpenAPI examples in the same backend/frontend slice; mark unfinished contracts OPEN. Preserve wire IDs/units and contract versions across web/app; do not export React components, session storage design or UI state as the app API. A contract/example is accepted only when exercised against the real delivered endpoint, not because a mock or curl template exists.

### 7. Save, retry, version and availability behavior

- Prepare explicit request bodies in named helpers/locals; use small cohesive screen/action owners. Avoid multi-step inline callbacks and a helper/bean per field. Reuse itemsApi and the existing request/session layer, not a second HTTP/auth client.
- Keep one pending mutation per editing scope. Retain the exact body/key/version, and selected File for upload, when the outcome is uncertain. Retry the same command, not a newly generated identity. Do not replay on an inspector click automatically. Scope switches must not dispatch a retained write to a different store.
- Recovery after reload is a separate required contract. Keep only a minimal account/store-scoped pending marker (operation, target IDs, key and expected version) in sessionStorage when needed, distinct from the inspector's in-memory payload history. Do not persist request bodies, files, tokens or captured responses there. Store switching clears payloads but may retain the same account's marker under its original store namespace; show/reconcile it only after selecting that store and reauthorizing. Account/logout/access loss clears affected markers; never replay another user's marker. On reload use the delivered source-result/item-event/pool-movement receipt lookup. If no receipt is found while a command may still be in flight, remain unresolved and block a fresh mutation; do not infer failure from current balances. Without a receipt contract, marker or retained exact request, offer explicit reconciliation rather than claiming automatic recovery.
- A validation failure preserves user input and displays field/server errors; editing the payload creates a new action identity. A 409 requires explicit re-read/reconciliation; do not automatically replace the expected version and resubmit. After exact replay, show the recorded receipt and refresh current state separately, since later actions may already have advanced it.
- Draft source version, item operational version, contentVersion and pool version are distinct. Apply AMEND checks the server-stored base content version; an availability/stock change during editing is not a reason to overwrite current operations. Show the current and proposed content clearly.
- Finalization leaves the item DISABLED; a new pool is zero. Stock receipt never enables it. Enabling does not receive stock, reopen a store, clear an independent pause or guarantee every customization combination. Use authoritative readiness/availability rather than a browser-derived sellable flag.
- Save/resume, refresh/deep link, back/cancel/leave, pending-photo polling, account/store switch and response-after-unmount behavior must continue to work. Do not replace unsaved input with a background fetch or let polling mutate the editor during an uncertain write.

### 8. Frontend delivery order paired with backend

W0–W6 functionality is implemented. Recorded finalization/operation/stock receipt recovery, content/stock/customer controls and representative local OWNER/MANAGER acceptance are covered in the delivery record below. Exhaustive rollout and two-store/volume acceptance remain separate; historical evidence above is retained. Source/module extraction does not require public API renames. Complete a functional vertical slice and capture its contracts before polishing or starting all future screens.

| Package | Backend dependency | Frontend delivery / exit |
|---|---|---|
| W0 | P0.1–P0.4/P0.6; S01/S02 | Freeze endpoint/field/example ledger, capture current draft regression baseline and add scoped request/response inspector. Prove extraction leaves browser contracts unchanged. Freeze exact-key reload recovery, minimal pending markers, BIGINT/time formats, compact receipts and lookup/filter/detail gaps before dependent controls. |
| W1 | Phase 1; S03/S04 | Typed schema-3 details/categories/pack/stock/attributes with staged NEW parents only; old/new drafts save/resume without losing fields. No operational table/lookup dependency yet. |
| W2 | Phase 2; S05/S06 | OWNER saved-source review/finalize, recorded DISABLED result/reload recovery, operational list/detail and bounded existing section/pool selection. MANAGER prepare/handoff without finalize; zero new pool and exact receipt replay. |
| W3 | Phase 3; S07 | Explicit enable/disable/archive, variant pause/deadline and safe history; role/readiness/version/conflict behavior. |
| W4 | Phase 4; S08 | Stock list/detail/movements and separate receive/count/waste/policy forms with exact quantities/reason/replay evidence. |
| W5 | Phase 5; S09/S10 | Current/proposed AMEND editor, OWNER apply, group/options/selection and stock association, operational option pause; preserve current operations and stable identities. |
| W6 | Phase 6; S11 | Read-only customer projection comparison, complete two-store OWNER/MANAGER run and export sanitized API contract examples for the app. |
| W7 | Phase 7/8; S12/S13, gated | Add review/rating inspection only after eligibility/moderation and any summary are delivered; never delay W1–W6 for this work. |

Likely touched owners during implementation: src/api.js for opt-in sanitized capture; src/main.jsx/current Activity or one cohesive inspector view; workspace/itemsApi.js for reviewed operations; ItemsPage/ItemEditor/ItemSellingEditor/ItemPhotos for draft fields; itemAction/itemValues/navigation/shared for exact values and existing retry/scope behavior. Add cohesive operational item and inventory views only when those phases land. Do not generate empty screens/files now or replace the current frontend stack.

### 9. Required end-to-end acceptance and evidence

| Scenario | Required observed result |
|---|---|
| Two stores and two roles | OWNER creates a draft; assigned MANAGER resumes/edits it; OWNER reviews/finalizes. Unassigned user/wrong store cannot read or mutate nested IDs; MANAGER cannot finalize/apply/archive/policy. |
| Complete form round trip | Every supported detail/pack/variant/category/choice field survives save/refresh/resume, exact JSON inspection and the applicable amendment path; legacy saves cannot erase new facts. |
| Real photos | Upload/order/cover/remove/retry and refresh with actual pending/ready/rejected/error states. Current protected previews only; late worker/editor updates cannot overwrite source. Real scan trust stays a separate infrastructure gate. |
| Disabled provisioning | Draft editing creates no operational graph; OWNER finalization creates one disabled item with stable identities and zero new stock. Refresh/replay returns the same result. Atomic rollback is proven by backend tests/API evidence, not inferred from a UI toast. |
| Availability versus stock | Enable with zero stock remains unavailable; receiving stock keeps a disabled item disabled; pause/deadline, inactive pool/category, closed/off-hours/suspended store and required choices produce correct customer-read behavior. |
| Exact stock | 500 ml × 4 consumes 4 COUNT; 500 g × 2 consumes 1,000 GRAM. Shared pools are not double-counted. Receive/count/waste/policy have reasons, pool versions and one movement for an exact retry. reserved stays zero. |
| Amendments/concurrency | MANAGER prepares prices/choices; OWNER applies exact accepted source. Two content amendments conflict correctly; intervening stock/availability is preserved. Revocation clears scoped data. Authorized suspension blocks writes but permits read-only input; stale-version input remains only with current read access. |
| Reload after uncertain command | After a committed response is lost, reload and recover its recorded receipt without a duplicate RECEIVE/COUNT/APPLY/finalize. An in-flight or unknown outcome stays unresolved; no new request key is generated. Current detail is labelled current, distinct from the historical receipt. |
| Failure/retry/navigation | Duplicate clicks, network failure before response, already-committed response loss, same-key changed payload, server 409/403/404/503, reload/leave/cancel and late cross-store responses have explicit outcomes. Do not describe an outage-before-commit check as response-loss evidence. |
| Inspector and app examples | Actual outgoing JSON/body/key and response/error/version/headers match Network/OpenAPI; binary/204/network failures are distinct; copy/export redaction and logout/revocation clearing work. No auth/OTP/financial capture. |
| Customer comparison | Safe customer adapter agrees with current item status/price/stock/pauses; no private data leaked, no operational-history fetch per card and correct backend pagination/filtering. No checkout/payment or stock reservation test. |

For each implemented W package, record frontend/backend revisions, environment, real role/store context, endpoint/contract version, redacted requests/responses, expected/observed result, meaningful screenshots only where needed, backend DB/S3 evidence reference, commands/results and unresolved acceptance gates here. Do not commit credentials, OTPs, personal documents or test runtime data. No data resets, feature enabling, service restart or deployment is performed merely by updating this document.

**Verification for this requirements update:** documentation/path/API inventory and diff checks only; no frontend source changes or new browser acceptance are claimed. When frontend code changes, run `npm run build` and the relevant real UI/API scenarios above; backend validation follows backend 17.24.19. Do not add a new test framework or redesign to complete this temporary test client.


#### Foundation implementation evidence — 2026-11-06

The backend P0.6 extraction preserves the existing item routes. The item screen now includes an opt-in Catalog API inspector using the existing HTTP/session wrapper. It captures serialized JSON, response JSON, versions, idempotency keys, HTTP attempts, network failures, 204 responses and binary/multipart metadata. It supports explicit copy, sanitized curl and selected-attempt JSON export. Capture is limited to the selected store's existing item routes, 30 entries and 65,536 characters per payload; oversized payloads are explicitly omitted. Store/page/account/logout/revocation clears capture and invalidates in-flight observers. Registration/auth activity remains metadata-only. New operational APIs are not implied by this frontend foundation.

Validation: `npm test` passes the inspector/transport tests for opt-in routing, revoked/cross-store late responses, nested private-data redaction, bounded history, shell quoting, serialized bodies, token refresh with stable key/body, no-response versus 204, binary/multipart metadata and observer isolation. `npm run build` passes. These are automated checks, not a fresh signed-in live acceptance run. Backend extraction passed 300 unit/controller tests and 36 container integration tests. W0 remains IN_PROGRESS; W1–W6 are not marked delivered. Product-type disclosure contracts and operational schema/API implementation remain the next backend work before the corresponding frontend controls.


#### Confirmed initial product types — 2026-11-06

The user approved `RESTAURANT_DISH`, `PACKAGED_PRODUCT` and `RAW_MEAT`. The details editor must use backend-advertised supported types, allow UNKNOWN dietary/allergen declarations in drafts, and display the backend's missing-disclosure errors before publication. Do not infer declarations from category/shop type, present a saved draft as publication-ready, or invent disclosure values. The precise per-type fields and governed codes remain part of backend contract completion before the corresponding frontend controls are enabled.


#### Catalog dashboard delivery and verification — 2026-11-06

W1–W6 functional controls are implemented against the delivered catalog-service APIs. The four item tabs separate drafts, operational catalog, physical stock and customer preview. Draft steps now include typed product content and saved-source review/finalize. Product facts, explicit dietary/allergen declarations, optional nutrition, additional category placements, independent display packs/MRP/order/piece/serving limits, existing section/pool choices and modifier groups/options are editable through ordinary bounded forms. The API inspector covers merchant catalog/stock and same-store customer reads. All outgoing/received business JSON and compact recorded receipts remain inspectable without auth tokens or raw file bytes.

Configuration supplies supported product types and current OWNER publication/policy capabilities. OWNER finalizes/applies/archives/changes policy; MANAGER can prepare amendments, pause/resume and receive/count/waste. Availability controls never edit prices; stock commands never enable an item. Operational reads include readiness reasons. Current applied content is displayed separately in AMEND review. Finalized drafts reload their recorded result. Customer preview supports category/dietary/price/stock filters, safe product details and authenticated approved thumbnails; disabled/archived items remain absent.

Reload recovery stores only a minimal account/store marker (operation/target/key/expected version), retains exact retry input in memory and reconciles through source-result/item-event/pool-movement endpoints. Receipt recovery verifies the original request key; null or UNRESOLVED stays blocked. Another mutation cannot bypass an unresolved store marker by changing tabs or opening a draft. Account/access loss clears affected state. Numeric JSON IDs/versions outside JavaScript's safe integer range are rejected before they become rounded commands. No automatic stale-version replacement/retry is performed.

`npm test` passed **17 tests** covering serialized requests/refresh identity, inspector scope/redaction/bounds, binary/multipart handling, exact receipt-key recovery, corrupt/cross-account markers and unsafe integers. `npm run build` passed. The paired backend full clean verification passed **308 unit/controller + 36 container integration tests**, zero failures/errors/skips; see backend 17.24.24 for exact API and validation contracts.

Real browser checks used normal OWNER/MANAGER login against an isolated upgraded database copy and separate LocalStack bucket. Fresh item details/category/SKU/pool/section/disclosures/photo were saved through the UI, finalized DISABLED with zero stock, hidden from customer reads, explicitly enabled and supplied with 10,000 GRAM. The customer detail and approved image loaded. MANAGER paused the SKU, counted unchanged stock and prepared a name amendment; OWNER applied it. Database evidence preserved ENABLED state, the pause and 10,000 GRAM; the ledger total matched. A subsequent modifier definition saved server IDs and resumed from saved source. The confirmed-start navigation warning found during this run was fixed and retested. Test fixtures used mock SMS delivery/generated local OTP and an explicitly synthetic LocalStack scan-success tag; no real SMS/GuardDuty acceptance is claimed.

Remaining acceptance is representative two-store/volume/failure/rollout coverage and production media/disclosure/serviceability/capacity gates, rather than missing operator controls. Ratings/order/checkout/reservation remain intentionally gated or outside scope. Original local data/configuration was preserved; test databases/buckets and runtime logs are session fixtures under `/tmp/dluto-catalog-e2e/`. The temporary OTP capture is removed when the isolated test server stops. This temporary dashboard remains a test client, not the finished consumer app.

**Acceptance cleanup:** the isolated backend/frontend test servers were stopped, test accounts signed out, temporary local OTP capture/code files removed, and this task's caffeinate hold released. The isolated database/bucket remain available as disposable verification fixtures; original local gisdb data, bucket setting and disabled item/worker flags were verified unchanged. Session summary: `/tmp/dluto-catalog-e2e/verification-summary.json`.

**Follow-up bug review — 2026-11-06:** requests/refresh now reject completions from an earlier sign-in while sharing ordinary token rotation within the current session. A delayed command completion can clear only its own exact recovery marker. Resource-specific 403/404 responses trigger a current store-access check before revocation cleanup; missing resources, owner-only denials with continuing access and unavailable probes preserve unknown-command evidence. Backend fixes make saved amendment-start replay independent of unrelated current source availability and allow content correction while retaining the current item's inactive pool.

Fresh verification: **27 frontend tests passed**, `npm run build` passed; paired backend clean verification passed **309 Surefire + 36 Failsafe = 345 tests**, zero failures/errors/skips. Architecture lint and both whitespace checks passed. This review adds automated regression evidence without a fresh signed-in browser acceptance claim. Remaining launch gates above are unchanged. Reports: `/Users/bibhu/Documents/Project-Mission/dluto-control-centre/reports/catalog-review-20261106/security.md` and `quality.md`; logs: `/tmp/dluto-catalog-review-20261106/`.

#### Pre-commit browser acceptance — 2026-11-07

`npm test` 27/27 and `npm run build` passed. Against an isolated copy of the local database and bucket, OWNER and MANAGER signed in through the normal OTP flow and exercised: draft details/category/selling/product content/photo upload; finalization to a DISABLED item with a zero pool; enable; receive 10 COUNT; customer preview (visible, unavailable with `STORE_CLOSED`); MANAGER pause, no-change count and amendment save; MANAGER denied apply; OWNER apply, which preserved ENABLED status, the variant pause, on-hand 10 and the ledger. Full evidence and limits are in the backend `merchant-service/prd/REQUIREMENTS.md` section 17.24.24 entry dated 2026-11-07. Not covered: two-store isolation, store-open availability, retry/reload-after-loss and failed-photo cases, and volume/rollout.

#### Second pre-commit pass — 2026-11-07

Added API and browser checks against the isolated copy: two stores and cross-store denial, suspended and open store behaviour, idempotent replay and conflicts, parallel stock race, a 26-item volume set with paging and filters, a lost response recovered after reload, double-click, photo rejections and the feature-gate kill switch. The findings listed in backend `merchant-service/prd/REQUIREMENTS.md` (same date) remain open, including the parent-category filter decision.

## Vendor fulfilment and settlements

The existing My shops workspace is the entry point for registration, team, bank setup, catalog, inventory and day-to-day shop operations. Each shop now links to Orders and Settlements. The backend derives access from current store membership.

| Workflow | Delivery and acceptance |
|---|---|
| Run the queue | Use the Open, New and In progress views. Review quantities, options, shop notes, cutlery and the decision deadline. Accept with prep minutes or reject with a reason, then mark accepted work Preparing and Ready for pickup. Continue pickup through the rider workflow. |
| Recover and review | Read the same scoped shop order after a conflict or missing response before offering another command. History pages picked up, delivered, rejected, cancelled and refunded orders. Test against a second shop and an unassigned account. |
| Reconcile payouts | Show the ledger balance, recent sales, commissions, refunds and payouts. The workspace shows bank transfer references to the owner. Payout batching, transfer recording and post-delivery item refunds are admin operations. |
| Follow-up scope | Design prep and capacity controls that affect customer ETA. Add merchant item-review access after the visibility contract is agreed. Define order alerts, operational reporting, and support for refund and pickup exceptions before rollout. |

Backend configuration continues to gate fulfilment and settlements. See [the vendor workspace backend contract](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#1815-vendor-operations-workspace).

**Acceptance on 2026-11-28.** The frontend build and 34 Node tests passed. Chromium used the real customer and merchant sites against an isolated local backend. Two customer orders were paid through the fake gateway. The owner recovered an acceptance whose response was lost, verified the saved 17-minute prep estimate, and marked that order ready. The owner rejected the second order and found its refunded state and reason in History. The settlement panels loaded, and the signed-in layout fit 320, 390 and 1280 pixel widths. The backend's 54 order integration tests cover manager and wrong-store authorization, fulfilment, and settlement posting.

## Vendor portal completion

The shop workspace now includes live decision alerts and pickup status, preparation and order capacity, item feedback, settlement statements, and support. Owners set the prep default. Owners and assigned managers can pause new orders for up to two hours while fulfilling orders already in the queue. Feedback shows only published reviews for items in the selected shop.

Statements use an inclusive date range in India time and export the same ledger entries the page displays. Order and payout links prefill support references. Vendors can follow their case through resolution in the administrator’s Vendor support queue. Payout cases are owner-only. Order alerts run in the portal while the selected shop is visible.

See [backend contracts and verification](../dluto-backend/merchant-service/prd/REQUIREMENTS.md#1815-vendor-operations-workspace).

**Acceptance on 2026-11-29.** Chromium verified owner prep settings, pause and resume, a portal alert from a paid test order, pickup status, an administrator resolution read back by the vendor, the published-review view, and a statement CSV download at phone width. The frontend build and 35 Node tests passed. The focused backend and migration suites passed 81 integration tests.

## Vendor portal UI and fixture preview

The workspace keeps the selected shop, its open status, and membership visible. Desktop navigation becomes a menu at phone widths. Orders show the decision queue, prep estimate, line items, and next action. The catalog opens on published items, inventory shows availability, and the item API inspector sits in an opt-in section below the catalog.

**Acceptance on 2026-11-29.** The production build and all 35 Node tests passed. Chromium placed an order through customer checkout with the fake gateway, accepted it with a 19-minute prep time, marked it Preparing and Ready for pickup, and opened the pickup support action. The order layout fit 320, 390, 768, and 1440 px widths. The signed-in shop switcher loaded Bawarchi Biryani House (14 published items), Family Bazaar Supermarket (20), and Annapurna Sweets & Bakery (15), including item details, a stored selling price, and available inventory. Chromium also verified the manager navigation and opt-in catalog API capture. The existing synthetic account is Owner at Bawarchi and was assigned Manager at the other two shops in the isolated local preview database.

**Close and reopen validation — 2026-11-29.** The forms reject blank and whitespace-only reasons before posting, trim submitted reasons, and display API reason errors beside the input. Chromium at 390 px verified focus, no write on invalid input, preserved input after a field-level API error, and a real close and reopen of Family Bazaar as Manager. All 35 Node tests and the production build passed. The three named operational preview fixtures had their registration status restored to the original seed value (APPROVED) in the isolated database, so reopening uses the normal activation checks.

**Operating hours and final preview refinements — 2026-11-29.** The weekly schedule shows each day, the shop timezone, and the current day. A day expands to edit up to three intervals, with inline validation for incomplete, overlapping and reversed times. Chromium checked Bawarchi’s saved schedule and saved then restored a split interval on Family Bazaar as Manager. The editor fit 320–1440 px. The portal refreshes alerts after an order decision and clears an expired capacity pause while the page stays open. Chromium simulated those two timing transitions. All 37 frontend tests and the production build passed. Verification used the isolated preview database.

**Vendor page review — 2026-11-29.** Reviewed the shop list, overview, orders, catalog/inventory/drafts/customer view, capacity, feedback, settlements, support, team, bank setup, invitations, and applications in Chromium using the isolated preview. Daily workflows now surface stock availability, incoming-order controls, item reviews, statement export, and case resolutions before technical references. Statement dates validate the inclusive 93-day limit before requesting a statement. The selected tabs retain contrast on hover. The browser checked 320, 390, 768, and 1440 px, including CSV download, Family Bazaar’s tracked stock, Bawarchi’s empty inventory state, and distinct owner and manager controls. All 38 frontend tests and the production build passed.

**Catalog & inventory tab review — 2026-11-29.** Catalog, Inventory, Drafts and Customer view have consistent loading, retry and empty states. Inventory distinguishes low or unavailable stock. Drafts separates editable drafts from finalized rows and opens the catalog result directly when available. Customer preview accepts rupees and sends exact integer paise. Chromium verified Family Bazaar’s 20 finalized items, tracked stock, recovery from a simulated draft-list connection failure, the live catalog result for Surf Excel Easy Wash, INR price filtering, and layouts from 320 to 1440 px. The legacy Surf Excel saved draft still fails backend storage integrity validation. Its live applied item remains accessible. All 39 frontend tests and the production build passed.

**Vendor workflow and connection recovery review — 2026-11-29.** Verified Capacity, Catalog and Settlements in the signed-in desktop app’s browser. The client now retries a transient GET failure once, logs requests with no response, and uses the current token if a late 401 arrives after the active session has already refreshed. Catalog uses the workspace’s existing settings read. Capacity, Catalog and Settlements retain their page headings and identify the failed read. Back to drafts returns to the Drafts list after a direct load. Chromium verified single-drop recovery, persistent failure with manual retry, and a real settlement CSV download. An isolated fake-gateway order at Family Bazaar reached Ready for pickup as Manager, and the Manager saw the administrator’s resolution to the linked pickup case. The Manager saved and resumed a new synthetic item draft. Owner views, application and invitation lists, and catalog/inventory/customer preview loaded. All 42 frontend tests and the production build passed. The seeded historical Surf Excel draft still fails its storage integrity check. The applied catalog entry and new drafts work.

**Catalog inventory balances — 2026-11-29.** Catalog rows show stock status, available quantity and reservations where present. Item details show each linked pool’s full balance and open its stock controls within Catalog. Shared pools appear once per item, and untracked selling options are labeled separately. The Inventory tab defaults to putting pools that need attention first, using server-side ordering before pagination. Chromium verified Family Bazaar’s live balances, Bawarchi’s untracked item, direct stock management, phone layout and both Inventory sorts on the isolated preview. All 43 frontend tests, the frontend build, the backend stock projection test, packaging and architecture lint passed.

**Published item editing — 2026-11-29.** The item header has an Edit item action for users with edit access. It opens the existing amendment draft with the current content version, preserves the exact request for an uncertain retry, and requires the shop Owner to apply edits. The inventory card explains manual availability. The Docker build and all 43 frontend tests passed. The browser had no active sign-in, so authenticated editing was not exercised. The seeded Hara Bhara Kebab application in shared gisdb has no saved draft source and needs fixture repair before its amendment can open.
