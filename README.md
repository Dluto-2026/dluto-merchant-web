# Dluto business registration frontend

**New maintainer / Claude handover:** read [AGENTS.md](AGENTS.md),
[CLAUDE.md](CLAUDE.md) and the paired backend
[engineering handoff](../dluto-backend/docs/ENGINEERING-HANDOFF.md).
Both repositories have uncommitted/untracked implementation at the 2026-11-06
handoff; preserve the working trees. The delivery/review entries at the end of
the maintained plan are current; earlier phase checkpoints are historical.

Separate React/Vite project for generic business information, shop image/opening hours and applicable business documents. Menus/catalogs/cuisines/POS are separate post-registration features.

Run the vendor portal at `http://localhost:5173` through the shared Docker stack. Its `/api/` proxy uses the same backend and Docker PostgreSQL database `gisdb` as the customer web.

```bash
docker compose -f ../dluto-backend/docker-compose.local.yml up -d --build backend vendor
```

See [AGENTS.md](AGENTS.md#docker-only-development-and-uat) for the rebuild workflow.

Use real existing Dluto OTP login. There is no demo login or fixed OTP. Submitted registrations await manual review. Food-business documents are conditional on business category/activity. Production-scanned files show pending/rejected states until the scanner supplies a clean result. The API activity panel shows real network operations without tokens or payloads.

Backend contract, deployment boundaries and the owner/manager/admin test-website plan live in the sibling [merchant requirements](../dluto-backend/merchant-service/prd/REQUIREMENTS.md), with the implemented owner/manager/admin flows and pending real-flow acceptance in section 14. New workspace entry points require backend system_property app.merchant.shops.enabled=true (default false), a backend restart and frontend configuration reload. No privileged account is seeded; the operator provisions a selected legitimate ADMIN separately. Local owner/admin/manager core-flow checks are recorded in section 14.12 of the backend requirements; extended multi-shop/concurrency acceptance remains pending. A production browser deployment should assess an HttpOnly cookie/BFF session design and CSP in addition to this API client.

Read [IMPLEMENTATION-AND-TEST-PLAN.md](IMPLEMENTATION-AND-TEST-PLAN.md) for the current operational shop scope and acceptance checklist, paired with backend section 16. It covers vendorAppId, typed hours, shop updated_at/version, CLOSE and real OWNER/MANAGER/ADMIN testing. Merchant-profile metadata and the merchant-table design are deferred; the new profile/recovery screens are removed. The existing OWNER masked Bank setup remains backed by onboarding evidence. Update both plans with contract changes and observed results.

The [active catalog test-dashboard plan](IMPLEMENTATION-AND-TEST-PLAN.md#catalog-and-inventory-test-dashboard--active-plan-2026-11-06) is paired with backend section 17.24 and the integrated `catalog-service` boundary. Prioritize complete OWNER/MANAGER item forms, actual API requests/responses and app-ready contract examples using simple controls. Operational finalization, availability, stock, amendments and customer preview are implemented, with scoped API payload inspection; the current general activity panel remains metadata-only.


## Vercel deployment

Import this repository with the Vite framework preset, build command `npm run build`, and output directory `dist`. In Vercel Project Settings → Environment Variables set:

```dotenv
VITE_API_BASE_URL=https://your-backend-domain.com
```

Use the backend root URL (an optional context-path prefix is supported), without `/api` or `/api/v1`, query parameters or credentials. Trailing slashes are removed. The value is public browser configuration, so never put secrets in it. All API operations use it, including OTP, token refresh, drafts, uploads and downloads. Vite embeds this setting at build time: redeploy after changing it and configure the appropriate Production/Preview environments.

On the backend deployment, set the database system_property `app.cors.allowed-origins` to the frontend's exact origins:

```text
https://your-partner-project.vercel.app,https://partners.your-domain.com
```

Include only the origins you actually use, with scheme and without a trailing slash or path. Preview URLs are separate origins; explicitly allow each required preview origin. Restart/redeploy the backend after changing the database property. Both auth and merchant routes share this allowlist, including Authorization/Idempotency-Key preflights and PATCH draft saves. CORS does not replace JWT ownership checks. The backend must be reachable from browsers over HTTPS; a deployed frontend cannot use your computer's localhost as its hosted backend.

For local work, copy `.env.example` to `.env.local`. Leave `VITE_API_BASE_URL` empty to use the local proxy. `DLUTO_BACKEND_URL` configures that development proxy only and is now also read from Vite env files. Restart the development server after editing env files. To exercise a built frontend against a separate local backend, build with `VITE_API_BASE_URL=http://127.0.0.1:8081`, run `npm run preview`, and allow `http://localhost:4173` in backend `app.cors.allowed-origins` database property.

References: [Vite env variables](https://vite.dev/guide/env-and-mode), [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

## Item draft frontend

With the existing item feature enabled, open My shops → Open shop → Items. The selected-store route supports start/resume, name/description/category saves, list search/status/pagination, and safe saved history. Saved drafts have stable URLs using view=items, shop and item. The backend supplies categories and edit permissions; an empty taxonomy permits incomplete draft saves and never inserts invented categories.

Create retries retain the same per-account/store request key. Unconfirmed saves retry the same key and body; conflicts retain local inputs until an explicit reload. Unsaved item edits warn on internal navigation and browser reload. Store/account changes unmount item state; denied item requests clear the current item view. API activity excludes bodies, tokens and private storage references.

Draft photos and selling setup are now implemented against the phase-2 backend: add/edit/remove COUNT/GRAM packs with exact INR prices, manual availability or a new homogeneous tracked pool, optional new store section, private JPEG/PNG uploads, processing states, gallery order/READY cover/remove/recheck and protected sanitized previews. New pool/section definitions stay in the draft; existing pool/section lookup, publication and stock management are now available in the catalog/stock tabs. Missing real scan results remain pending; the browser cannot mark a photo clean. The worker is separately gated and requires trusted GuardDuty coverage for the private quarantine prefix. The initial renditions are metadata-free JPEG using the JDK codec; WebP awaits codec validation. The item gate remains a backend setting (app.merchant.items.enabled); the frontend has no bypass or hardcoded enable flag. See the paired plan for validation and environment state.


Phase-2 local verification: production builds and focused exact-money/API/navigation checks pass; the signed-in OWNER saved/resumed a 500g option, staged stock/section setup, uploaded/reordered/removed synthetic photos, recovered a photo command after a backend outage, and edited ₹49.50 to exactly ₹49.51. Draft 1 is version 11 and remains unpublished with a pending-scan photo. The backend verifies all immutable references and keeps original schema-1 history. Real clean/threat scan and two-store/MANAGER live acceptance remain pending. See backend section 17.19 and the paired frontend plan for evidence and default-disabled environment state.
