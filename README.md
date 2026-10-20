# Dluto business registration frontend

Separate React/Vite project for generic business information, shop image/opening hours and applicable business documents. Menus/catalogs/cuisines/POS are separate post-registration features.

Run `npm ci`, `npm run dev`, then open http://localhost:5173. Build with `npm run build`. The dev proxy targets the existing backend at port 8081; override DLUTO_BACKEND_URL when needed.

Use real existing Dluto OTP login. There is no demo login or fixed OTP. Submitted registrations await manual review. Food-business documents are conditional on business category/activity. Production-scanned files show pending/rejected states until the scanner supplies a clean result. The API activity panel shows real network operations without tokens or payloads.

Backend contract and deployment boundaries live in the sibling merchant-service/docs directory. A production browser deployment should assess an HttpOnly cookie/BFF session design and CSP in addition to this API client.
