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
  } catch (error) {
    console.warn('Could not read the saved authentication token.', error);
    return null;
  }
}

function getErrorMessage(payload, fallback) {
  if (typeof payload === 'string' && payload.trim()) return payload;
  if (!payload || typeof payload !== 'object') return fallback;
  const validationMessages = Array.isArray(payload.errors)
    ? payload.errors
      .map((error) => {
        if (typeof error === 'string') return error;
        if (typeof error?.message !== 'string') return '';
        return error.field ? `${error.field}: ${error.message}` : error.message;
      })
      .filter(Boolean)
    : [];
  const message = payload.message ?? payload.title ?? payload.detail;
  if (typeof message === 'string') {
    return validationMessages.length
      ? `${message} ${validationMessages.join(' ')}`
      : message;
  }
  if (payload.errors && typeof payload.errors === 'object') {
    const messages = Object.values(payload.errors)
      .flatMap((value) => Array.isArray(value) ? value : [value])
      .map((value) => typeof value === 'string' ? value : value?.message)
      .filter((value) => typeof value === 'string' && value.length > 0);
    if (messages.length) return messages.join(' ');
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
  let payload;
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch (error) {
      if (response.ok) {
        throw new ApiError('The server returned an invalid JSON response.', response.status, error);
      }
      payload = null;
    }
  } else {
    payload = await response.text();
  }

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
  } catch (error) {
    throw new Error('Unable to save the authentication token on this device.', { cause: error });
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (error) {
    console.error('Could not remove the saved authentication token.', error);
  }
}

export function hasAuthToken() {
  return Boolean(readAuthToken());
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function requireArrayResponse(result, resourceName) {
  const items = Array.isArray(result) ? result : result?.items ?? result?.Items;
  if (!Array.isArray(items)) {
    throw new ApiError(`The server returned an invalid ${resourceName} response.`, 502, result);
  }
  return items;
}

export function resolveApiUrl(path) {
  if (!path) return '';
  try {
    const pageOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    const apiOrigin = new URL(API_BASE_URL, pageOrigin);
    return new URL(path, `${apiOrigin.toString().replace(/\/$/, '')}/`).toString();
  } catch (error) {
    console.error('Could not resolve the API resource URL.', error);
    return path;
  }
}
