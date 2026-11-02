const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const AUTH_TOKEN_KEY = 'retailshop-auth-token';

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function readAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function getErrorMessage(payload, fallback) {
  if (typeof payload === 'string' && payload.trim()) return payload;
  if (!payload || typeof payload !== 'object') return fallback;
  if (typeof payload.message === 'string') return payload.message;
  if (typeof payload.title === 'string') return payload.title;
  if (typeof payload.detail === 'string') return payload.detail;
  if (payload.errors && typeof payload.errors === 'object') {
    return Object.values(payload.errors).flat().join(' ');
  }
  return fallback;
}

export async function apiRequest(path, { body, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  const token = readAuthToken();
  if (token) requestHeaders.set('Authorization', `Bearer ${token}`);

  let requestBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    body: requestBody,
    headers: requestHeaders,
  });

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => '');

  if (!response.ok) {
    throw new ApiError(
      getErrorMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    );
  }

  if (payload && typeof payload === 'object' && payload.success === true && 'data' in payload) {
    return payload.data;
  }
  return payload;
}

export function saveAuthToken(token) {
  if (!token) return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Authentication still works for the current page session.
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage restrictions; subsequent requests can still proceed anonymously.
  }
}

export function hasAuthToken() {
  return Boolean(readAuthToken());
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function resolveApiUrl(path) {
  if (!path) return '';
  try {
    const pageOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    const apiOrigin = new URL(API_BASE_URL, pageOrigin);
    return new URL(path, `${apiOrigin.toString().replace(/\/$/, '')}/`).toString();
  } catch {
    return path;
  }
}
