import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';

async function startServer(context) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('login rejects invalid role values with the standard validation response', async (context) => {
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/User/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ LoginName: 'customer.one', Password: 'longpassword', Role: 'Manager' }),
  });
  const payload = await response.json();

  assert.equal(response.status, 400);
  assert.equal(payload.success, false);
  assert.equal(payload.message, 'Validation failed.');
  assert.ok(payload.errors.length > 0);
});

test('profile requires a bearer token', async (context) => {
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/User/profile`);
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.equal(payload.success, false);
  assert.equal(payload.message, 'Authentication is required.');
});

test('user listing requires an admin bearer token', async (context) => {
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/users`);
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.equal(payload.success, false);
  assert.equal(payload.message, 'Authentication is required.');
});

test('online payment callback rejects an invalid signature before database access', async (context) => {
  const previousSecret = process.env.PAYMENT_CALLBACK_SECRET;
  process.env.PAYMENT_CALLBACK_SECRET = 'test-secret-with-more-than-32-characters';
  context.after(() => {
    if (previousSecret === undefined) delete process.env.PAYMENT_CALLBACK_SECRET;
    else process.env.PAYMENT_CALLBACK_SECRET = previousSecret;
  });
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/payments/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Payment-Signature': 'sha256=00' },
    body: JSON.stringify({
      paymentId: '4af0131d-7884-42c6-824a-e9cd6ecc296e',
      status: 'Successful',
      amount: 10,
      referenceNumber: 'test-reference',
    }),
  });
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.equal(payload.message, 'Payment callback signature is invalid.');
});

test('Razorpay webhook rejects invalid signatures before database access', async (context) => {
  const previousSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = 'test-razorpay-webhook-secret-12345';
  context.after(() => {
    if (previousSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = previousSecret;
  });
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/payments/razorpay/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': '00' },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.equal(payload.message, 'Razorpay webhook signature is invalid.');
});

test('Razorpay webhook signature uses the exact raw body and acknowledges unrelated events', async (context) => {
  const previousSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const secret = 'test-razorpay-webhook-secret-12345';
  process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  context.after(() => {
    if (previousSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = previousSecret;
  });
  const baseUrl = await startServer(context);
  const rawBody = JSON.stringify({ event: 'order.paid' });
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');
  const response = await fetch(`${baseUrl}/api/payments/razorpay/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': signature },
    body: rawBody,
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload.data, { received: true, ignored: true });
});