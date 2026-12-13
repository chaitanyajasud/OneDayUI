import assert from 'node:assert/strict';
import test from 'node:test';
import {
  loginSchema,
  registerUserSchema,
  userListQuerySchema,
} from '../src/validators/user.validators.js';

test('customer registration accepts the existing frontend DTO fields', () => {
  const result = registerUserSchema.safeParse({
    firstName: 'Maya',
    lastName: 'Patel',
    email: 'maya@example.com',
    phoneNumber: '',
    password: 'correct-horse-battery',
  });
  assert.equal(result.success, true);
});

test('login accepts the legacy customer role but rejects unsupported roles', () => {
  assert.equal(loginSchema.safeParse({ loginName: 'maya', password: 'password', role: 'User' }).success, true);
  assert.equal(loginSchema.safeParse({ loginName: 'maya', password: 'password', role: 'Manager' }).success, false);
});

test('password validation enforces bcrypt byte length', () => {
  const result = registerUserSchema.safeParse({
    firstName: 'Maya',
    lastName: 'Patel',
    email: 'maya@example.com',
    password: '\u{1F512}'.repeat(19),
  });
  assert.equal(result.success, false);
});

test('user search can be restricted to active customers', () => {
  const result = userListQuerySchema.safeParse({
    search: 'Maya',
    role: 'Customer',
    status: '1',
    page: '1',
    pageSize: '8',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.status, 1);
  assert.equal(userListQuerySchema.safeParse({ role: 'Manager' }).success, false);
});