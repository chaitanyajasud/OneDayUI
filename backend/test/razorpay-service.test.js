import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  assertRazorpayConfigured,
  isValidRazorpaySignature,
  isValidRazorpayWebhookSignature,
} from '../src/services/razorpay.service.js';

test('Razorpay checkout accepts matching test and live credentials only', (context) => {
  const previous = {
    mode: process.env.RAZORPAY_MODE,
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  };
  context.after(() => {
    if (previous.mode === undefined) delete process.env.RAZORPAY_MODE;
    else process.env.RAZORPAY_MODE = previous.mode;
    if (previous.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previous.keyId;
    if (previous.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previous.keySecret;
  });

  process.env.RAZORPAY_MODE = 'test';
  process.env.RAZORPAY_KEY_ID = 'rzp_test_example';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';
  assert.deepEqual(assertRazorpayConfigured(), { keyId: 'rzp_test_example', mode: 'test' });

  process.env.RAZORPAY_MODE = 'live';
  process.env.RAZORPAY_KEY_ID = 'rzp_live_example';
  assert.deepEqual(assertRazorpayConfigured(), { keyId: 'rzp_live_example', mode: 'live' });

  process.env.RAZORPAY_KEY_ID = 'rzp_test_example';
  assert.throws(assertRazorpayConfigured, { statusCode: 503 });
});

test('Razorpay checkout signature is bound to the order and payment identifiers', () => {
  const orderId = 'order_example';
  const paymentId = 'pay_example';
  const secret = 'test-secret';
  const signature = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  assert.equal(isValidRazorpaySignature(orderId, paymentId, signature, secret), true);
  assert.equal(isValidRazorpaySignature(orderId, paymentId, '0'.repeat(64), secret), false);
  assert.equal(isValidRazorpaySignature('other_order', paymentId, signature, secret), false);
});

test('Razorpay webhook signature is bound to the exact raw request body', () => {
  const rawBody = Buffer.from('{"event":"payment.captured"}');
  const secret = 'webhook-secret';
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');

  assert.equal(isValidRazorpayWebhookSignature(rawBody, signature, secret), true);
  assert.equal(isValidRazorpayWebhookSignature(Buffer.from('{}'), signature, secret), false);
  assert.equal(isValidRazorpayWebhookSignature(rawBody, 'invalid', secret), false);
});
