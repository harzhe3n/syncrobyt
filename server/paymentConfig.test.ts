import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIraqPhoneLocal,
  getManualPaymentConfig,
  normalizeIraqPhone,
  toPublicPaymentConfig,
} from './paymentConfig.ts';

test('normalizes Iraqi mobile numbers in local and international formats', () => {
  assert.equal(normalizeIraqPhone('0751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('+964 751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('00964 751 532 3868'), '7515323868');
  assert.equal(normalizeIraqPhone('12345'), null);
  assert.equal(formatIraqPhoneLocal('7515323868'), '07515323868');
});

test('hides receiverPhone from public payment config and exposes QR code URL', () => {
  const config = getManualPaymentConfig({
    FIB_RECEIVER_PHONE: '7515323868',
    FIB_MIN_USD: '3',
    FIB_MIN_IQD: '3900',
  });
  assert.equal(config.configured, true);
  assert.equal(config.receiverPhone, '+964 751 532 3868');
  assert.equal(config.qrCodeUrl, '/fib-qr.png');
  assert.equal(config.priceDisplay, '$3 / 3,900 IQD');

  const pub = toPublicPaymentConfig(config);
  assert.equal(pub.configured, true);
  assert.equal(pub.qrCodeUrl, '/fib-qr.png');
  assert.equal('receiverPhone' in pub, false);
});
