import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  computeHashSign,
  createSignedAuthProof,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyHashSign,
  verifyPassword,
  verifySignedAuthProof,
} from './authCrypto.ts';
import { createServerApp } from './app.ts';
import { UserStore } from './userStore.ts';

const TEST_SECRET = 'test-syncrobyt-hmac-secret-0123456789abcdef';

async function withServer(
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const store = new UserStore(null);
  const app = createServerApp({ store, secret: TEST_SECRET, serveStatic: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test('hashPassword uses unique per-password scrypt salts and verifies accurately', () => {
  const h1 = hashPassword('CorrectHorseBatteryStaple');
  const h2 = hashPassword('CorrectHorseBatteryStaple');
  assert.ok(h1.startsWith('scrypt$'));
  assert.notEqual(h1, h2);
  assert.equal(verifyPassword('CorrectHorseBatteryStaple', h1), true);
  assert.equal(verifyPassword('CorrectHorseBatteryStaple', h2), true);
  assert.equal(verifyPassword('WrongPassword', h1), false);
  assert.equal(verifyPassword('CorrectHorseBatteryStaple', `${h1.slice(0, -2)}00`), false);
});

test('computeHashSign and signAuthToken produce verifiable HMAC-SHA256 signatures', () => {
  const sig = computeHashSign('payload-data', TEST_SECRET);
  assert.equal(verifyHashSign('payload-data', sig, TEST_SECRET), true);
  assert.equal(verifyHashSign('tampered-data', sig, TEST_SECRET), false);
  assert.equal(verifyHashSign('payload-data', sig, 'wrong-secret'), false);

  const token = signAuthToken(
    { id: 'acc_1', email: 'araz@syncrobyt.app', fullName: 'Araz' },
    TEST_SECRET,
    3600
  );
  const claims = verifyAuthToken(token, TEST_SECRET);
  assert.ok(claims);
  assert.equal(claims.sub, 'acc_1');
  assert.equal(claims.email, 'araz@syncrobyt.app');

  const parts = token.split('.');
  const tamperedToken = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}X`;
  assert.equal(verifyAuthToken(tamperedToken, TEST_SECRET), null);

  const expiredToken = signAuthToken(
    { id: 'acc_1', email: 'araz@syncrobyt.app', fullName: 'Araz' },
    TEST_SECRET,
    -10
  );
  assert.equal(verifyAuthToken(expiredToken, TEST_SECRET), null);
});

test('createSignedAuthProof binds account fields to HMAC-SHA256 signature', () => {
  const account = {
    id: 'acc_42',
    email: 'araz@syncrobyt.app',
    fullName: 'Araz',
    licenseKey: 'SYNC-2026-ABCD-1234',
  };
  const proof = createSignedAuthProof(account, TEST_SECRET);
  assert.equal(proof.algorithm, 'HMAC-SHA256');
  assert.equal(verifySignedAuthProof(account, proof, TEST_SECRET), true);
  assert.equal(
    verifySignedAuthProof({ ...account, email: 'attacker@example.com' }, proof, TEST_SECRET),
    false
  );
});

test('Express /api/auth/register, /login, /me, /verify, /license, and /logout flow works end-to-end', async () => {
  await withServer(async (baseUrl) => {
    // 1. Register a new account
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Araz Harzhen',
        email: 'Araz@SyncroByt.app',
        password: 'supersecretpassword',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as {
      ok: boolean;
      account: { id: string; email: string; passwordHash?: string; license: null };
      token: string;
      hashSign: { algorithm: string; payloadHash: string; issuedAt: string; signature: string };
    };
    assert.equal(regJson.ok, true);
    assert.equal(regJson.account.email, 'araz@syncrobyt.app');
    assert.equal(regJson.account.passwordHash, undefined);
    assert.ok(regJson.token.includes('.'));
    assert.equal(regJson.hashSign.algorithm, 'HMAC-SHA256');

    const setCookie = regRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('sb_session='));

    // 2. Duplicate registration returns 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another',
        email: 'araz@syncrobyt.app',
        password: 'otherpassword',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Login with wrong password fails with 401
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'araz@syncrobyt.app',
        password: 'wrong-password',
      }),
    });
    assert.equal(badLoginRes.status, 401);

    // 4. Login with valid password succeeds and returns fresh signed token + hashSign
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'araz@syncrobyt.app',
        password: 'supersecretpassword',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as typeof regJson;
    assert.equal(loginJson.ok, true);
    assert.equal(loginJson.account.id, regJson.account.id);

    // 5. Verify token + hashSign via /api/auth/verify
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: loginJson.token,
        hashSign: loginJson.hashSign,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as { ok: boolean; valid: boolean };
    assert.equal(verifyJson.valid, true);

    // 6. Fetch /api/auth/me with Bearer token
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = (await meRes.json()) as { ok: boolean; account: { email: string } };
    assert.equal(meJson.account.email, 'araz@syncrobyt.app');

    // 7. Issue license for authenticated user
    const licRes = await fetch(`${baseUrl}/api/license`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`,
      },
      body: JSON.stringify({ osPlatform: 'windows', priceDisplay: '$3' }),
    });
    assert.equal(licRes.status, 200);
    const licJson = (await licRes.json()) as {
      ok: boolean;
      license: { key: string; osPlatform: string; priceDisplay: string };
      hashSign: { signature: string };
    };
    assert.match(licJson.license.key, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);
    assert.equal(licJson.license.osPlatform, 'windows');
    assert.ok(licJson.hashSign.signature);

    // 8. Logout clears cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
  });
});
