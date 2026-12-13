import assert from 'node:assert/strict';
import test from 'node:test';
import { isUniqueConstraintError } from '../src/utils/sql-errors.js';

test('detects SQL uniqueness errors preceding a statement-terminated error', () => {
  const error = Object.assign(new Error('The statement has been terminated.'), {
    number: 3621,
    precedingErrors: [Object.assign(new Error('Unique key violation.'), { number: 2627 })],
  });

  assert.equal(isUniqueConstraintError(error), true);
});

test('does not classify unrelated SQL errors as unique violations', () => {
  assert.equal(isUniqueConstraintError(Object.assign(new Error('Conversion failed.'), { number: 245 })), false);
});
