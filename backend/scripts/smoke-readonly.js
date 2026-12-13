import '../src/config/env.js';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, getUserTableSqlName } from '../src/config/database.js';
import { getJwtSecret } from '../src/config/auth.js';

const apiBase = process.env.SMOKE_API_BASE_URL || 'http://127.0.0.1:5173/api';
const pool = await getDatabasePool();
const userTable = getUserTableSqlName();
const textRole = userTable === '[dbo].[One_User]';
const adminResult = await pool.request()
  .input('AdminRole', textRole ? sql.NVarChar(100) : sql.Int, textRole ? 'Admin' : 0)
  .query(`SELECT TOP (1) Id FROM ${userTable} WHERE [Role] = @AdminRole AND [Status] = 1 ORDER BY Id`);
if (!adminResult.recordset.length) throw new Error('No active admin is available for the smoke test.');

const adminId = adminResult.recordset[0].Id;
const token = jwt.sign({ role: 'Admin', roleId: 0 }, getJwtSecret(), { subject: String(adminId), expiresIn: '2m' });
const headers = { Authorization: `Bearer ${token}` };
const missingId = '2147483647';
const missingGuid = crypto.randomUUID();
let failures = 0;

async function check(name, path, expected, options = {}) {
  const request = {
    method: options.method ?? 'GET',
    headers: { ...headers, ...(options.headers ?? {}) },
  };
  if (options.formData) {
    request.body = options.formData;
  } else if (options.body !== undefined) {
    request.headers['Content-Type'] = 'application/json';
    request.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${apiBase}${path}`, request);
  const payload = await response.json().catch(() => ({}));
  const passed = response.status === expected;
  if (!passed) failures += 1;
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}: ${response.status}; expected ${expected}${passed ? '' : `; ${payload.message ?? 'no message'}`}`);
  return payload;
}

const products = await check('products list', '/products?page=1&pageSize=5', 200);
const productId = products.data?.items?.[0]?.productId;
const categories = await check('categories list', '/categories', 200);
const categoryId = categories.data?.[0]?.categoryId;
if (!productId || !categoryId) throw new Error('APPDB needs at least one product and category for live smoke testing.');

const checks = [
  ['API health', '/health', 200],
  ['database health', '/health/database', 200],
  ['profile', '/User/profile', 200],
  ['user search/page', '/users?page=1&pageSize=5', 200],
  ['user missing', `/users/${missingId}`, 404],
  ['user create validation', '/users', 400, { method: 'POST', body: {} }],
  ['user update missing', `/users/${missingId}`, 404, { method: 'PUT', body: { FirstName: 'Smoke' } }],
  ['user deactivate missing', `/users/${missingId}`, 404, { method: 'DELETE' }],
  ['registration validation', '/users/register', 400, { method: 'POST', body: { Email: 'invalid' } }],
  ['legacy category list', '/products/Category', 200],
  ['category get', `/categories/${categoryId}`, 200],
  ['category create validation', '/categories', 400, { method: 'POST', body: {} }],
  ['category update missing', `/categories/${missingId}`, 404, { method: 'PUT', body: { Name: 'Smoke' } }],
  ['category delete missing', `/categories/${missingId}`, 404, { method: 'DELETE' }],
  ['inventory list', '/inventory', 200],
  ['inventory detail', `/inventory/${productId}`, 200],
  ['inventory update missing', `/inventory/${missingId}`, 404, { method: 'PUT', body: { delta: -1 } }],
  ['product get', `/products/${productId}`, 200],
  ['product create validation', '/products', 400, { method: 'POST', body: {} }],
  ['legacy product create validation', '/products/Create', 400, { method: 'POST', body: {} }],
  ['legacy category create validation', '/products/Category/Create', 400, { method: 'POST', body: {} }],
  ['product update missing', `/products/${missingId}`, 404, { method: 'PUT', body: { Name: 'Smoke' } }],
  ['product delete missing', `/products/${missingId}`, 404, { method: 'DELETE' }],
  ['product image list', `/product-images/product/${productId}`, 200],
  ['image upload missing file', '/product-images', 400, { method: 'POST', formData: new FormData() }],
  ['image update missing', `/product-images/${missingId}`, 404, { method: 'PUT', body: {} }],
  ['image delete missing', `/product-images/${missingId}`, 404, { method: 'DELETE' }],
  ['orders list', '/orders?page=1&pageSize=5', 200],
  ['order detail missing', `/orders/${missingGuid}`, 404],
  ['order requires idempotency', '/orders', 400, { method: 'POST', body: { items: [{ productId, quantity: 1 }] } }],
  ['payment list', '/payments?paymentStatus=1', 200],
  ['payment for missing order', `/orders/${missingGuid}/payments`, 404, { method: 'POST', body: { amount: 1, paymentMethod: 'Cash' }, headers: { 'Idempotency-Key': 'smoke-payment-0001' } }],
  ['confirm missing payment', `/payments/${missingGuid}/confirm`, 404, { method: 'PATCH' }],
  ['refund missing payment', `/payments/${missingGuid}/refund`, 404, { method: 'POST' }],
  ['customer balance', `/customers/${adminId}/balance`, 200],
  ['customer transaction history', `/transactions/customer/${adminId}?page=1&pageSize=5`, 200],
  ['transaction list', '/transactions?page=1&pageSize=5', 200],
  ['customer adjustment validation', `/customers/${adminId}/adjustments`, 400, { method: 'POST', body: {} }],
  ['shop ledger validation', '/transactions/shop-ledger', 400, { method: 'POST', body: {} }],
  ['dashboard summary', '/dashboard/summary', 200],
  ['invalid payment callback signature', '/payments/callback', 401, {
    method: 'POST',
    body: { paymentId: missingGuid, status: 'Successful', amount: 1, referenceNumber: 'smoke' },
    headers: { 'X-Payment-Signature': 'sha256=00' },
  }],
];

for (const [name, path, expected, options] of checks) await check(name, path, expected, options);
console.log(`Read-only endpoint smoke summary: ${checks.length + 3 - failures} passed, ${failures} failed.`);
if (failures) process.exitCode = 1;