import assert from 'node:assert/strict';
import test from 'node:test';
import {
  orderIdSchema,
  paymentCallbackSchema,
  paymentIdSchema,
  paymentSchema,
} from '../src/validators/transaction.validators.js';

test('payment requests accept the frontend payment DTO field names', () => {
  assert.equal(paymentSchema.safeParse({ amount: 25.5, paymentMethod: 'Cash' }).success, true);
  assert.equal(paymentSchema.safeParse({ Amount: 25.5, PaymentMethod: 'Cash' }).success, false);
});

test('transaction routes accept SQL Server sequential GUIDs', () => {
  const id = '00112233-4455-F667-B889-AABBCCDDEEFF';
  assert.equal(orderIdSchema.safeParse({ id }).success, true);
  assert.equal(paymentIdSchema.safeParse({ paymentId: id }).success, true);
  assert.equal(paymentCallbackSchema.safeParse({
    paymentId: id,
    status: 'Successful',
    amount: 25.5,
    referenceNumber: 'test-reference',
  }).success, true);
  assert.equal(orderIdSchema.safeParse({ id: 'not-a-guid' }).success, false);
});
