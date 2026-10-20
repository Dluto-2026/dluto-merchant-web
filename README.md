# Dluto business registration frontend

Separate React/Vite project for generic business information, shop image/opening hours and applicable business documents. Menus/catalogs/cuisines/POS are separate post-registration features.

Run `npm ci`, `npm run dev`, then open http://localhost:5173. Build with `npm run build`. The dev proxy targets the existing backend at port 8081; override DLUTO_BACKEND_URL when needed.

Use real existing Dluto OTP login. There is no demo login or fixed OTP. Submitted registrations await manual review. Food-business documents are conditional on business category/activity. Production-scanned files show pending/rejected states until the scanner supplies a clean result. The API activity panel shows real network operations without tokens or payloads.

Backend contract and deployment boundaries live in the sibling merchant-service/docs directory. A production browser deployment should assess an HttpOnly cookie/BFF session design and CSP in addition to this API client.


## Vercel deployment

Import this repository with the Vite framework preset, build command `npm run build`, and output directory `dist`. In Vercel Project Settings → Environment Variables set:

```dotenv
VITE_API_BASE_URL=https://your-backend-domain.com
```

Use the backend root URL (an optional context-path prefix is supported), without `/api` or `/api/v1`, query parameters or credentials. Trailing slashes are removed. The value is public browser configuration, so never put secrets in it. All API operations use it, including OTP, token refresh, drafts, uploads and downloads. Vite embeds this setting at build time: redeploy after changing it and configure the appropriate Production/Preview environments.

On the backend deployment, set the existing environment variable to the frontend's exact origin:

```dotenv
CORS_ORIGINS=https://your-partner-project.vercel.app,https://partners.your-domain.com
```

Include only the origins you actually use, with scheme and without a trailing slash or path. Preview URLs are separate origins; explicitly allow each required preview origin. Restart/redeploy the backend after changing its variable. Both auth and merchant routes share this allowlist, including Authorization/Idempotency-Key preflights and PATCH draft saves. CORS does not replace JWT ownership checks. The backend must be reachable from browsers over HTTPS; a deployed frontend cannot use your computer's localhost as its hosted backend.

For local work, copy `.env.example` to `.env.local`. Leave `VITE_API_BASE_URL` empty to use the local proxy. `DLUTO_BACKEND_URL` configures that development proxy only and is now also read from Vite env files. Restart the development server after editing env files. To exercise a built frontend against a separate local backend, build with `VITE_API_BASE_URL=http://127.0.0.1:8081`, run `npm run preview`, and allow `http://localhost:4173` in backend CORS_ORIGINS.

References: [Vite env variables](https://vite.dev/guide/env-and-mode), [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).
