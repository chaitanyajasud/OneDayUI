import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveUserRole } from '../src/utils/user-role.js';

test('resolves the supplied C# role enum values', () => {
  assert.deepEqual(resolveUserRole(0), { name: 'Admin', value: 0 });
  assert.deepEqual(resolveUserRole(1), { name: 'CSR', value: 1 });
  assert.deepEqual(resolveUserRole(2), { name: 'Customer', value: 2 });
});

test('maps the frontend legacy User value to Customer', () => {
  assert.deepEqual(resolveUserRole('User'), { name: 'Customer', value: 2 });
});

test('rejects unknown roles', () => {
  assert.throws(() => resolveUserRole('Manager'), { statusCode: 400 });
});