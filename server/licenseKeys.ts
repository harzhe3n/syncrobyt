import crypto from 'node:crypto';

const COMPUTER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LICENSE_ALPHABET = COMPUTER_ID_ALPHABET;

export function normalizeComputerId(input: string): string | null {
  const normalized = input.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const body = normalized.startsWith('SB') ? normalized.slice(2) : normalized;
  if (
    body.length !== 16 ||
    [...body].some((char) => !COMPUTER_ID_ALPHABET.includes(char))
  ) {
    return null;
  }
  return `SB-${body.match(/.{4}/g)!.join('-')}`;
}

function base32(input: Buffer): string {
  let bits = 0;
  let value = 0;
  let result = '';

  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += LICENSE_ALPHABET[(value >>> bits) & 31];
      value &= (1 << bits) - 1;
    }
  }
  if (bits > 0) {
    result += LICENSE_ALPHABET[(value << (5 - bits)) & 31];
  }
  return result.match(/.{1,4}/g)!.join('-');
}

export function createLicenseKey(computerId: string, privateKeyBase64: string): string {
  const normalizedId = normalizeComputerId(computerId);
  if (!normalizedId) {
    throw new Error('Invalid SyncroByt Computer ID.');
  }
  if (!privateKeyBase64.trim()) {
    throw new Error('License signing key is not configured.');
  }

  const body = normalizedId.replace(/[^A-Z0-9]/g, '').slice(2);
  const privateKeyDer = Buffer.from(privateKeyBase64.trim(), 'base64');
  if (privateKeyDer.length === 0) {
    throw new Error('License signing key is invalid.');
  }

  const privateKey = crypto.createPrivateKey({
    key: privateKeyDer,
    format: 'der',
    type: 'pkcs8',
  });
  if (
    privateKey.asymmetricKeyType !== 'ec' ||
    privateKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
  ) {
    throw new Error('License signing key must be an ECDSA P-256 PKCS#8 key.');
  }

  const message = Buffer.from(`SYNCROBIT-LIC:V2:${body}`, 'utf8');
  const signature = crypto.sign('sha256', message, {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  if (signature.length !== 64) {
    throw new Error('License signature has an unexpected length.');
  }

  return `SB-${base32(Buffer.concat([Buffer.from([0x01]), signature]))}`;
}
