import { createHash } from 'node:crypto';

const paymentMethods = new Map([
  ['cash', { name: 'Cash', value: 1 }],
  ['online', { name: 'Online', value: 2 }],
  ['upi', { name: 'Online', value: 2 }],
]);

export const paymentStatuses = new Map([
  [1, 'Pending'],
  [2, 'Successful'],
  [3, 'Failed'],
  [4, 'Refunded'],
]);

const FREE_DELIVERY_THRESHOLD_CENTS = 4500;
const DELIVERY_FEE_CENTS = 495;

export function calculateShippingCents(subtotalCents) {
  if (!Number.isSafeInteger(subtotalCents) || subtotalCents < 0) {
    throw new Error('Order subtotal is invalid.');
  }
  return subtotalCents >= FREE_DELIVERY_THRESHOLD_CENTS ? 0 : DELIVERY_FEE_CENTS;
}

export function resolvePaymentMethod(value) {
  if (typeof value === 'number' && (value === 1 || value === 2)) {
    return [...paymentMethods.values()].find((method) => method.value === value);
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (/^[12]$/.test(normalized)) return resolvePaymentMethod(Number(normalized));
    const method = paymentMethods.get(normalized);
    if (method) return method;
  }
  const error = new Error('Payment method must be Cash, Online, or UPI.');
  error.statusCode = 400;
  throw error;
}

export function normalizeOrderItems(items) {
  const quantities = new Map();
  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0) {
      const error = new Error('Order items contain an invalid product or quantity.');
      error.statusCode = 400;
      throw error;
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  return [...quantities.entries()]
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((left, right) => left.productId - right.productId);
}

export function amountToCents(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Amount is invalid.');
  return Math.round((amount + Number.EPSILON) * 100);
}

export function centsToAmount(cents) {
  return Number((cents / 100).toFixed(2));
}

export function requestFingerprint(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest();
}

export function requireIdempotencyKey(value) {
  if (typeof value !== 'string' || value.trim().length < 8 || value.trim().length > 150) {
    const error = new Error('An Idempotency-Key header between 8 and 150 characters is required.');
    error.statusCode = 400;
    throw error;
  }
  return value.trim();
}