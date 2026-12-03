import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIraqPhoneLocal,
  getManualPaymentConfig,
  normalizeIraqPhone,
} from './paymentConfig.ts';

test('normalizes Iraqi mobile numbers in local and international formats', () => {
  assert.equal(normalizeIraqPhone('0751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('+964 751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('00964 751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('12345'), null);
  assert.equal(formatIraqPhoneLocal('7515323868'), '07515323868');
});

test('uses configured receiver and amount values for public manual-payment instructions', () => {
  const config = getManualPaymentConfig({
    FIB_RECEIVER_PHONE: '7515323868',
    FIB_MIN_USD: '3',
    FIB_MIN_IQD: '3900',
  });
  assert.equal(config.configured, true);
  assert.equal(config.receiverPhone, '+964 751 532 3868');
  assert.equal(config.priceDisplay, '$3 / 3,900 IQD');

  const missing = getManualPaymentConfig({});
  assert.equal(missing.configured, false);
  assert.equal(missing.receiverPhone, '');
});
