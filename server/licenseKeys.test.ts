import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createLicenseKey, normalizeComputerId } from './licenseKeys.ts';

test('normalizes and validates a SyncroByt Computer ID', () => {
  assert.equal(normalizeComputerId('sb-abcd-efgh-jklm-npqr'), 'SB-ABCD-EFGH-JKLM-NPQR');
  assert.equal(normalizeComputerId('SB-ABCD-EFGH-IJKL-NPQR'), null);
  assert.equal(normalizeComputerId('SB-ABCD-EFGH-JKLM'), null);
});

test('creates an app-verifiable P-256 license key bound to the Computer ID', () => {
  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const privateDer = pair.privateKey.export({ format: 'der', type: 'pkcs8' });
  const privateBase64 = Buffer.from(privateDer).toString('base64');
  const key = createLicenseKey('SB-ABCD-EFGH-JKLM-NPQR', privateBase64);

  assert.match(key, /^SB-(?:[A-HJ-NP-Z2-9]{4}-){25}[A-HJ-NP-Z2-9]{4}$/);

  const encoded = key.slice(3).replace(/-/g, '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of encoded) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 0xff);
      value &= (1 << bits) - 1;
    }
  }
  const payload = Buffer.from(bytes);
  assert.equal(payload.length, 65);
  assert.equal(payload[0], 0x01);
  assert.equal(
    crypto.verify(
      'sha256',
      Buffer.from('SYNCROBIT-LIC:V2:ABCDEFGHJKLMNPQR', 'utf8'),
      { key: pair.publicKey, dsaEncoding: 'ieee-p1363' },
      payload.subarray(1)
    ),
    true
  );
  assert.throws(() => createLicenseKey('SB-ABCD-EFGH-JKLM-NPQR', ''), /not configured/);
});
