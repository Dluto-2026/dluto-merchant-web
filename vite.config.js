import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';

// Production builds ship a restrictive Content-Security-Policy. The API origin is the build-time
// VITE_API_BASE_URL, so connect-src allows only that origin. Dev keeps no policy: Vite injects
// inline scripts for hot reload, which a strict policy would block.
function contentSecurityPolicy(apiBaseUrl) {
  let apiOrigin = '';
  if (apiBaseUrl) {
    try { apiOrigin = new URL(apiBaseUrl).origin; } catch { apiOrigin = ''; }
  }
  const connect = ["'self'", apiOrigin].filter(Boolean).join(' ');
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    `connect-src ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export default defineConfig(({mode, command}) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      {
        name: 'dluto-content-security-policy',
        apply: 'build',
        transformIndexHtml(html) {
          const policy = contentSecurityPolicy(env.VITE_API_BASE_URL);
          return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`);
        },
      },
    ],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {'/api': {target: env.DLUTO_BACKEND_URL || 'http://127.0.0.1:8081', changeOrigin: true}},
    },
    preview: {port: 4173},
  };
});
