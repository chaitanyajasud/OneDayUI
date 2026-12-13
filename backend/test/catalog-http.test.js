import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';
import {
  catalogIdSchema,
  inventoryUpdateSchema,
  productImageIdSchema,
  productListQuerySchema,
} from '../src/validators/catalog.validators.js';
import { orderSchema, paymentCallbackSchema, reportQuerySchema } from '../src/validators/transaction.validators.js';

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
    fetch(`${baseUrl}/api/categories/1/image`, { method: 'POST' }),
    fetch(`${baseUrl}/api/categories/1`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"Name":"Updated"}' }),
    fetch(`${baseUrl}/api/categories/1`, { method: 'DELETE' }),
    fetch(`${baseUrl}/api/inventory/1`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"delta":1}' }),
    fetch(`${baseUrl}/api/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"items":[]}' }),
    fetch(`${baseUrl}/api/dashboard/summary`),
  ];
  const responses = await Promise.all(requests);
  assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401, 401, 401]);
});

test('inventory updates require exactly one nonnegative quantity or delta', () => {
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: 0 }).success, true);
  assert.equal(inventoryUpdateSchema.safeParse({ delta: -1 }).success, true);
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: 1, delta: 1 }).success, false);
  assert.equal(inventoryUpdateSchema.safeParse({ quantity: -1 }).success, false);
});

test('catalog and product-image IDs must be positive integers', () => {
  assert.equal(catalogIdSchema.safeParse({ id: '12' }).success, true);
  assert.equal(productImageIdSchema.safeParse({ id: '12' }).success, true);
  assert.equal(catalogIdSchema.safeParse({ id: 'invalid' }).success, false);
  assert.equal(productImageIdSchema.safeParse({ id: '0' }).success, false);
});

test('product list can filter by a normalized category name', () => {
  const result = productListQuerySchema.safeParse({ categoryName: '  Pain Relief  ' });
  assert.equal(result.success, true);
  assert.equal(result.data.categoryName, 'Pain Relief');
  assert.equal(productListQuerySchema.safeParse({ categoryName: '' }).success, false);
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

test('dashboard report date range rejects an end date before its start date', () => {
  assert.equal(reportQuerySchema.safeParse({
    startDate: '2026-12-02T00:00:00.000Z',
    endDate: '2026-12-01T23:59:59.999Z',
  }).success, false);
  assert.equal(reportQuerySchema.safeParse({
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2026-12-02T00:00:00.000Z',
  }).success, true);
});