import assert from 'node:assert/strict';
import test from 'node:test';
import { createWhatsAppLink, getWhatsAppNumber } from '../../src/services/whatsapp.js';

test('WhatsApp links support Indian local and international phone formats', () => {
  assert.equal(getWhatsAppNumber('98765 43210'), '919876543210');
  assert.equal(getWhatsAppNumber('09876543210'), '919876543210');
  assert.equal(getWhatsAppNumber('+1 (415) 555-2671'), '14155552671');
  assert.equal(getWhatsAppNumber('0091 98765 43210'), '919876543210');
  assert.equal(getWhatsAppNumber('12345'), '');
});

test('WhatsApp receipt link URL-encodes the receipt message', () => {
  assert.equal(
    createWhatsAppLink('9876543210', 'Order #123\nTotal: ₹25.00'),
    'https://wa.me/919876543210?text=Order%20%23123%0ATotal%3A%20%E2%82%B925.00',
  );
  assert.equal(createWhatsAppLink('', 'receipt'), '');
});
