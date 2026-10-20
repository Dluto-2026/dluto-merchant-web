import {apiUrl} from './config.js';
const SESSION = 'dluto-merchant-session';
let refreshInFlight;
export const deviceId = localStorage.getItem('dluto-merchant-device') || crypto.randomUUID();
localStorage.setItem('dluto-merchant-device', deviceId);
export function session() {
  try { return JSON.parse(sessionStorage.getItem(SESSION) || 'null'); }
  catch { return null; }
}
export function storeSession(value) {
  if (value) sessionStorage.setItem(SESSION, JSON.stringify(value));
  else sessionStorage.removeItem(SESSION);
  window.dispatchEvent(new Event('merchant-session'));
}
export function requestKey() { return crypto.randomUUID(); }
async function refresh() {
  if (!refreshInFlight) refreshInFlight = (async () => {
    const saved = session();
    if (!saved?.refreshToken) throw new Error('Please sign in again.');
    const response = await fetch(apiUrl('/api/v1/auth/token/refresh'), {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({refreshToken: saved.refreshToken, deviceId}),
    });
    if (!response.ok) { storeSession(null); throw new Error('Your session expired. Please sign in again.'); }
    const next = await response.json();
    storeSession({...saved, ...next});
  })().finally(() => { refreshInFlight = undefined; });
  return refreshInFlight;
}
export async function request(path, {method = 'GET', body, key, raw = false, retry = true} = {}) {
  const token = session()?.accessToken;
  const headers = {...(body && !(body instanceof FormData) ? {'Content-Type': 'application/json'} : {}),
    ...(token ? {Authorization: `Bearer ${token}`} : {}), ...(key ? {'Idempotency-Key': key} : {})};
  const started = performance.now();
  let response;
  try { response = await fetch(apiUrl(path), {method, headers, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body)}); }
  catch { throw new Error('Cannot reach Dluto. Please check your connection and try again.'); }
  window.dispatchEvent(new CustomEvent('merchant-api', {detail: {id: crypto.randomUUID(), method, path: apiUrl(path),
    status: response.status, ms: Math.round(performance.now() - started), time: new Date().toLocaleTimeString()}}));
  if (response.status === 401 && token && retry) {
    await refresh(); return request(path, {method, body, key, raw, retry: false});
  }
  if (!response.ok) {
    const value = await response.json().catch(() => ({}));
    const error = new Error(value.message || value.error?.message || `Request failed (${response.status}).`);
    error.status = response.status; error.details = value; throw error;
  }
  return raw ? response.blob() : response.status === 204 ? null : response.json();
}
const base = '/api/v1/merchant';
export const api = {
  configuration: () => request(`${base}/configuration`),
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
