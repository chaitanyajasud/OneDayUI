import assert from 'node:assert/strict';
import test from 'node:test';
import {
  amountToCents,
  centsToAmount,
  normalizeOrderItems,
  requestFingerprint,
  requireIdempotencyKey,
  resolvePaymentMethod,
} from '../src/utils/transaction-domain.js';

test('order item normalization combines duplicates and sorts product IDs', () => {
  assert.deepEqual(normalizeOrderItems([
    { productId: 7, quantity: 1 },
    { productId: 2, quantity: 3 },
    { productId: 7, quantity: 2 },
  ]), [
    { productId: 2, quantity: 3 },
    { productId: 7, quantity: 3 },
  ]);
});

test('money calculations operate in integer cents', () => {
  assert.equal(amountToCents(1.005), 101);
  assert.equal(centsToAmount(101), 1.01);
});

test('payment methods accept names and the documented enum values', () => {
  assert.deepEqual(resolvePaymentMethod('cash'), { name: 'Cash', value: 1 });
  assert.deepEqual(resolvePaymentMethod(2), { name: 'Online', value: 2 });
  assert.throws(() => resolvePaymentMethod('Credit'), { statusCode: 400 });
});

test('idempotency keys are bounded and fingerprints are deterministic', () => {
  assert.equal(requireIdempotencyKey('request-123'), 'request-123');
  assert.throws(() => requireIdempotencyKey('short'), { statusCode: 400 });
  assert.deepEqual(requestFingerprint({ amount: 10 }), requestFingerprint({ amount: 10 }));
  assert.notDeepEqual(requestFingerprint({ amount: 10 }), requestFingerprint({ amount: 11 }));
});