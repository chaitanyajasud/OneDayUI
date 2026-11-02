import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';
import { inventoryUpdateSchema } from '../src/validators/catalog.validators.js';
import { orderSchema, paymentCallbackSchema } from '../src/validators/transaction.validators.js';

async function startServer(context) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('catalog, inventory, order, and report writes require authentication', async (context) => {
  const baseUrl = await startServer(context);
  const requests = [
    fetch(`${baseUrl}/api/products`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(`${baseUrl}/api/inventory/1`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"delta":1}' }),
    fetch(`${baseUrl}/api/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"items":[]}' }),
    fetch(`${baseUrl}/api/dashboard/summary`),
  ];
  const responses = await Promise.all(requests);
  assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401]);
});

test('inventory updates require exactly one nonnegative quantity or delta', () => {
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: 0 }).success, true);
  assert.equal(inventoryUpdateSchema.safeParse({ delta: -1 }).success, true);
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: 1, delta: 1 }).success, false);
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: -1 }).success, false);
});

test('order credit-sale flag is a JSON boolean and callback payload is validated', () => {
  assert.equal(orderSchema.safeParse({ items: [{ productId: 1, quantity: 1 }], creditSale: false }).success, true);
  assert.equal(orderSchema.safeParse({ items: [{ productId: 1, quantity: 1 }], creditSale: 'false' }).success, false);
  assert.equal(paymentCallbackSchema.safeParse({
    paymentId: '4af0131d-7884-42c6-824a-e9cd6ecc296e',
    status: 'Successful',
    amount: 10,
    referenceNumber: 'test-reference',
  }).success, true);
});