import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AuthTokenClaims {
  sub: string;
  email: string;
  fullName: string;
  deviceId?: string;
  activationKey?: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthHashSign {
  algorithm: 'HMAC-SHA256';
  payloadHash: string;
  issuedAt: string;
  signature: string;
}

const SCRYPT_KEY_LEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const DEFAULT_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

let cachedDevSecret: string | null = null;

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

/**
 * Resolves the HMAC signing secret from AUTH_SECRET, or persists a generated
 * 32-byte secret under .data/auth.secret for local development consistency.
 */
export function getAuthSecret(secretDir?: string): string {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (cachedDevSecret) {
    return cachedDevSecret;
  }

  const baseDir = secretDir ?? path.resolve(process.cwd(), '.data');
  const secretFile = path.join(baseDir, 'auth.secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) {
        cachedDevSecret = existing;
        return cachedDevSecret;
      }
    }
    fs.mkdirSync(baseDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    cachedDevSecret = generated;
    return cachedDevSecret;
  } catch {
    cachedDevSecret = crypto.randomBytes(32).toString('hex');
    return cachedDevSecret;
  }
}

/**
 * Hashes a plaintext password with a per-user 16-byte cryptographic random salt
 * using Node's scrypt KDF. Format: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, SCRYPT_PARAMS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash using constant-time comparison.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (expectedBuf.length !== SCRYPT_KEY_LEN) return false;
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, SCRYPT_PARAMS);
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Computes a SHA-256 hex digest of an arbitrary string payload.
 */
export function sha256Hex(payload: string): string {
  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Produces an HMAC-SHA256 base64url signature over the provided payload.
 */
export function computeHashSign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('base64url');
}

/**
 * Verifies an HMAC-SHA256 base64url signature in constant time.
 */
export function verifyHashSign(payload: string, signature: string, secret: string): boolean {
  if (!payload || !signature || !secret) return false;
  try {
    const expected = computeHashSign(payload, secret);
    const actualBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Creates an HMAC-SHA256 signed session token (header.payload.signature).
 */
export function signAuthToken(
  user: {
    id: string;
    email: string;
    fullName: string;
    deviceId?: string;
    activationKey?: string;
  },
  secret: string,
  ttlSeconds: number = DEFAULT_TOKEN_TTL_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: AuthTokenClaims = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    ...(user.deviceId ? { deviceId: user.deviceId } : {}),
    ...(user.activationKey ? { activationKey: user.activationKey } : {}),
    iat: now,
    exp: now + ttlSeconds,
    jti: crypto.randomUUID(),
  };

  const headerB64 = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'SBT' }));
  const payloadB64 = toBase64Url(JSON.stringify(claims));
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = computeHashSign(signingInput, secret);
  return `${signingInput}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and checks expiry.
 */
export function verifyAuthToken(
  token: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): AuthTokenClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signature] = parts;
  if (!headerB64 || !payloadB64 || !signature) return null;

  try {
    const header = JSON.parse(fromBase64Url(headerB64).toString('utf8')) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== 'HS256' || header.typ !== 'SBT') return null;

    if (!verifyHashSign(`${headerB64}.${payloadB64}`, signature, secret)) {
      return null;
    }

    const claims = JSON.parse(fromBase64Url(payloadB64).toString('utf8')) as AuthTokenClaims;
    if (!claims.sub || !claims.email || typeof claims.exp !== 'number') {
      return null;
    }
    if (claims.exp <= nowSeconds) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

/**
 * Builds a canonical SHA-256 payload digest and signs it with HMAC-SHA256
 * so clients and downstream services can verify auth/license responses.
 */
export function createSignedAuthProof(
  account: { id: string; email: string; fullName: string; licenseKey?: string | null },
  secret: string,
  issuedAt: string = new Date().toISOString()
): AuthHashSign {
  const canonical = JSON.stringify({
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    licenseKey: account.licenseKey ?? null,
  });
  const payloadHash = sha256Hex(canonical);
  const signature = computeHashSign(`${payloadHash}.${issuedAt}`, secret);
  return {
    algorithm: 'HMAC-SHA256',
    payloadHash,
    issuedAt,
    signature,
  };
}

/**
 * Verifies a signed auth proof against an account snapshot and the server HMAC secret.
 */
export function verifySignedAuthProof(
  account: { id: string; email: string; fullName: string; licenseKey?: string | null },
  proof: AuthHashSign,
  secret: string
): boolean {
  if (!proof || proof.algorithm !== 'HMAC-SHA256' || !proof.payloadHash || !proof.issuedAt || !proof.signature) {
    return false;
  }
  const canonical = JSON.stringify({
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    licenseKey: account.licenseKey ?? null,
  });
  const expectedHash = sha256Hex(canonical);
  if (expectedHash !== proof.payloadHash) return false;
  return verifyHashSign(`${proof.payloadHash}.${proof.issuedAt}`, proof.signature, secret);
}
