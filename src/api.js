import {apiUrl} from './config.js';
const SESSION = 'dluto-merchant-session';
const REQUEST_RETRY_DELAY_MS = 250;
const isOnline = () => globalThis.navigator?.onLine !== false;
let refreshInFlight;
let sessionGeneration = 0;
export const deviceId = localStorage.getItem('dluto-merchant-device') || crypto.randomUUID();
localStorage.setItem('dluto-merchant-device', deviceId);
export function session() {
  try { return JSON.parse(sessionStorage.getItem(SESSION) || 'null'); }
  catch { return null; }
}
function persistSession(value) {
  if (value) sessionStorage.setItem(SESSION, JSON.stringify(value));
  else sessionStorage.removeItem(SESSION);
  window.dispatchEvent(new Event('merchant-session'));
}
export function storeSession(value) {
  sessionGeneration += 1;
  persistSession(value);
}
export function requestKey() { return crypto.randomUUID(); }
function requireCurrentSession(generation) {
  if (generation !== sessionGeneration) {
    throw new Error('Your session changed. Retry from the current signed-in account.');
  }
}
async function refresh(generation) {
  requireCurrentSession(generation);
  if (!refreshInFlight || refreshInFlight.generation !== generation) {
    const attempt = {generation};
    attempt.promise = (async () => {
      const saved = session();
      if (!saved?.refreshToken) throw new Error('Please sign in again.');
      const response = await fetch(apiUrl('/api/v1/auth/token/refresh'), {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({refreshToken: saved.refreshToken, deviceId}),
      });
      requireCurrentSession(generation);
      if (!response.ok) {
        storeSession(null);
        throw new Error('Your session expired. Please sign in again.');
      }
      const next = await response.json();
      requireCurrentSession(generation);
      // Token rotation stays in this sign-in generation; account changes cancel older work.
      persistSession({...saved, ...next});
    })().finally(() => {
      if (refreshInFlight === attempt) refreshInFlight = undefined;
    });
    refreshInFlight = attempt;
  }
  return refreshInFlight.promise;
}

function inspectedBody(serializedBody) {
  if (serializedBody instanceof FormData) {
    return { multipart: Array.from(serializedBody.entries()).map(([field, value]) =>
      typeof value === 'string' ? { field, value } :
        { field, filename: value.name.split(/[\\/]/).pop(), type: value.type, bytes: value.size }) };
  }
  return serializedBody === undefined ? undefined : JSON.parse(serializedBody);
}

export async function request(path, {method = 'GET', body, key, raw = false, retry = true, observe, attempt = 1, sessionBound = true, retryRead = true, retryKeyedNetworkFailure = false} = {}) {
  const generation = sessionGeneration;
  const requireRequestSession = () => {
    if (sessionBound) requireCurrentSession(generation);
  };
  const token = session()?.accessToken;
  const headers = {...(body && !(body instanceof FormData) ? {'Content-Type': 'application/json'} : {}),
    ...(token ? {Authorization: `Bearer ${token}`} : {}), ...(key ? {'Idempotency-Key': key} : {})};
  const serializedBody = body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body);
  const requestSnapshot = observe ? inspectedBody(serializedBody) : undefined;
  const started = performance.now();
  const timestamp = new Date().toISOString();
  const url = apiUrl(path);
  function capture(status, value, responseHeaders, outcome) {
    if (!observe) return;
    try {
      observe({ method, url: new URL(url, window.location.origin).href, path, timestamp,
        ms: Math.round(performance.now() - started), status, attempt, outcome,
        requestHeaders: { ...(headers['Content-Type'] ? {'Content-Type': headers['Content-Type']} : {}),
          ...(key ? {'Idempotency-Key': key} : {}) },
        responseHeaders: { contentType: responseHeaders?.get('content-type') || null,
          requestId: responseHeaders?.get('x-request-id') || null,
          traceId: responseHeaders?.get('x-correlation-id') || null },
        request: requestSnapshot, response: value });
    } catch { /* Inspection must never change the result of a business request. */ }
  }
  function activity(status) {
    window.dispatchEvent(new CustomEvent('merchant-api', { detail: {
      id: crypto.randomUUID(), method, path: url, status,
      ms: Math.round(performance.now() - started), time: new Date().toLocaleTimeString(),
    } }));
  }
  const retryOptions = {method, body, key, raw, retry, observe, attempt: attempt + 1, sessionBound, retryRead, retryKeyedNetworkFailure};
  const canRetryRead = () => method === 'GET' && retryRead && isOnline();
  async function retryOnce() {
    await new Promise(resolve => setTimeout(resolve, REQUEST_RETRY_DELAY_MS));
    requireRequestSession();
    return request(path, {...retryOptions, retryRead: false, retryKeyedNetworkFailure: false});
  }

  let response;
  try { response = await fetch(url, {method, headers, body: serializedBody}); }
  catch {
    requireRequestSession();
    activity(0);
    capture(0, null, null, 'NO_RESPONSE');
    if (canRetryRead() || (retryKeyedNetworkFailure && key && isOnline())) return retryOnce();
    throw new Error('Cannot reach Dluto. Please check your connection and try again.');
  }
  requireRequestSession();
  activity(response.status);
  if ([502, 504].includes(response.status) && canRetryRead()) {
    const value = await response.json().catch(() => null);
    capture(response.status, value, response.headers, 'HTTP_ERROR');
    return retryOnce();
  }
  if (response.status === 401 && token && retry) {
    capture(401, null, response.headers, 'AUTH_REFRESH');
    // An older 401 may arrive after a concurrent request has already refreshed this session.
    if (token === session()?.accessToken) await refresh(generation);
    requireRequestSession();
    return request(path, {...retryOptions, retry: false});
  }
  if (!response.ok) {
    const value = await response.json().catch(() => ({}));
    requireRequestSession();
    capture(response.status, value, response.headers, 'HTTP_ERROR');
    const error = new Error(value.message || value.error?.message || `Request failed (${response.status}).`);
    error.status = response.status; error.details = value; throw error;
  }
  if (response.status === 204) {
    capture(204, null, response.headers, 'EMPTY_RESPONSE');
    return null;
  }
  if (raw) {
    const blob = await response.blob();
    requireRequestSession();
    capture(response.status, {binary: true, contentType: blob.type, bytes: blob.size}, response.headers, 'SUCCESS');
    return blob;
  }
  try {
    const value = await response.json();
    requireRequestSession();
    capture(response.status, value, response.headers, 'SUCCESS');
    return value;
  } catch (error) {
    capture(response.status, null, response.headers, 'INVALID_JSON');
    throw error;
  }
}
const base = '/api/v1/merchant';
export const api = {
  configuration: () => request(`${base}/configuration`, {sessionBound:false}),
  list: (q = '', status = '', page = 0) => request(`${base}/applications?${new URLSearchParams({q, status, page})}`),
  create: key => request(`${base}/applications`, {method: 'POST', body: {serviceType: 'merchant'}, key}),
  step: (id, step) => request(`${base}/applications/${id}/steps/${step}`),
  save: (id, step, expectedVersion, sections) => request(`${base}/applications/${id}/steps/${step}`, {method: 'PATCH', body: {expectedVersion, sections}}),
  submit: (id, step, expectedVersion, key) => request(`${base}/applications/${id}/steps/${step}/submit`, {method: 'POST', body: {expectedVersion}, key}),
  verify: (id, expectedVersion, type) => request(`${base}/applications/${id}/verifications`, {method: 'POST', body: {expectedVersion, type}, key: requestKey()}),
  challenge: (id, expectedVersion, field) => request(`/api/v1/auth/otp/merchant/applications/${id}/contact-challenges`, {method: 'POST', body: {expectedVersion, field}, key: requestKey()}),
  confirm: (id, challengeId, code) => request(`/api/v1/auth/otp/merchant/applications/${id}/contact-challenges/${challengeId}/confirm`, {method: 'POST', body: {code}, key: requestKey()}),
  upload: (id, purpose, file) => {
    const body = new FormData(); body.append('purpose', purpose); body.append('file', file);
    return request(`${base}/applications/${id}/files`, {method: 'POST', body});
  },
  file: (id, fileId) => request(`${base}/applications/${id}/files/${fileId}`, {raw: true}),
  sendOtp: phoneNumber => request('/api/v1/auth/otp/send', {method: 'POST', body: {phoneNumber}}),
  verifyOtp: async (phoneNumber, otp) => {
    const value = await request('/api/v1/auth/otp/verify', {method: 'POST', body: {phoneNumber, otp, deviceId, platform: 'WEB', deviceName: 'Dluto Merchant Web', appVersion: '1.0.0'}});
    storeSession(value); return value;
  },
};
