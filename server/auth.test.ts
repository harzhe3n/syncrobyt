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
import { ActivationCodeStore } from './activationCodes.ts';
import { createServerApp } from './app.ts';
import { ProcessedFibTxStore } from './fibPayment.ts';
import { KeyLeaseStore } from './keyLeases.ts';
import { PaymentOrderStore } from './paymentOrders.ts';
import { UserStore } from './userStore.ts';

const TEST_SECRET = 'test-syncrobyt-hmac-secret-0123456789abcdef';
const TEST_ADMIN_SECRET = 'test-syncrobyt-admin-secret-0123456789abcdef';

async function withServer(
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const store = new UserStore(null);
  const app = createServerApp({
    store,
    orders: new PaymentOrderStore(null),
    processedFibStore: new ProcessedFibTxStore(null),
    activationCodes: new ActivationCodeStore(null),
    keyLeases: new KeyLeaseStore(null),
    secret: TEST_SECRET,
    adminSecret: TEST_ADMIN_SECRET,
    paymentConfig: {
      provider: 'FIB',
      receiverPhone: '+964 751 532 3868',
      amountUsd: 3,
      amountIqd: 3900,
      priceDisplay: '$3 / 3,900 IQD',
      configured: true,
    },
    licenseKeyGenerator: (computerId) => `TEST-KEY-${computerId}`,
    serveStatic: false,
  });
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

test('accounts only receive a license after an admin approves a pending payment order', async () => {
  await withServer(async (baseUrl) => {
    const publicDownload = await fetch(`${baseUrl}/api/download/windows`, {
      redirect: 'manual',
    });
    assert.equal(publicDownload.status, 401);
    assert.equal(publicDownload.headers.get('cache-control'), 'no-store');

    // 1. Register a new account
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Araz Harzhen',
        email: 'Araz@SyncroByt.app',
        phone: '0751 532 3868',
        password: 'supersecretpassword',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as {
      ok: boolean;
      account: { id: string; email: string; phone?: string; passwordHash?: string; license: null };
      token: string;
      hashSign: { algorithm: string; payloadHash: string; issuedAt: string; signature: string };
    };
    assert.equal(regJson.ok, true);
    assert.equal(regJson.account.email, 'araz@syncrobyt.app');
    assert.equal(regJson.account.phone, '7515323868');
    assert.equal(regJson.account.passwordHash, undefined);
    assert.ok(regJson.token.includes('.'));
    assert.equal(regJson.hashSign.algorithm, 'HMAC-SHA256');

    const configRes = await fetch(`${baseUrl}/api/payment/config`);
    assert.equal(configRes.status, 200);
    const configJson = (await configRes.json()) as {
      ok: boolean;
      payment: { receiverPhone?: string };
    };
    assert.equal(configJson.payment.receiverPhone, '+964 751 532 3868');

    const setCookie = regRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('sb_session='));

    // 2. Duplicate registration returns 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another',
        email: 'araz@syncrobyt.app',
        phone: '0750 999 8877',
        password: 'otherpassword',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 2b. Duplicate phone registration returns 409
    const dupPhoneRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another Phone',
        email: 'other@syncrobyt.app',
        phone: '+964 751 532 3868',
        password: 'otherpassword',
      }),
    });
    assert.equal(dupPhoneRes.status, 409);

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

    // 7. The old instant-issue endpoint is disabled.
    const licRes = await fetch(`${baseUrl}/api/license`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`,
      },
      body: JSON.stringify({ osPlatform: 'windows', priceDisplay: '$3' }),
    });
    assert.equal(licRes.status, 410);

    // 8. Invalid optional device IDs cannot create an order.
    const invalidOrder = await fetch(`${baseUrl}/api/payment/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`,
      },
      body: JSON.stringify({ computerId: 'not-a-computer-id', senderPhone: '07515323868' }),
    });
    assert.equal(invalidOrder.status, 400);

    // 8b. Purchasing with a different phone number than the registered account phone is rejected (403).
    const wrongPhoneOrder = await fetch(`${baseUrl}/api/payment/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`,
      },
      body: JSON.stringify({ senderPhone: '0750 111 2233' }),
    });
    assert.equal(wrongPhoneOrder.status, 403);

    // 9. A valid request without Computer ID remains pending and does not issue a license.
    const orderRes = await fetch(`${baseUrl}/api/payment/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`,
      },
      body: JSON.stringify({
        senderPhone: '07515323868',
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderJson = (await orderRes.json()) as {
      ok: boolean;
      order: { id: string; referenceCode: string; status: string; computerId?: string | null };
    };
    assert.equal(orderJson.order.status, 'pending');
    assert.equal(orderJson.order.computerId, null);
    assert.match(orderJson.order.referenceCode, /^SB[A-HJ-NP-Z2-9]{4}$/);

    const pendingMeRes = await fetch(`${baseUrl}/api/payment/orders/mine`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    const pendingMe = (await pendingMeRes.json()) as {
      ok: boolean;
      order: { status: string };
      account: { license: null };
    };
    assert.equal(pendingMe.order.status, 'pending');
    assert.equal(pendingMe.account.license, null);

    // 9b. Unapproved user cannot download the installer yet (403).
    const unpaidDownload = await fetch(`${baseUrl}/api/download/windows`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
      redirect: 'manual',
    });
    assert.equal(unpaidDownload.status, 403);

    // 10. Only the configured admin secret can approve and issue a key.
    const deniedAdmin = await fetch(`${baseUrl}/api/admin/orders`, {
      headers: { Authorization: 'Bearer wrong-admin-secret' },
    });
    assert.equal(deniedAdmin.status, 401);

    const approveRes = await fetch(
      `${baseUrl}/api/admin/orders/${orderJson.order.id}/approve`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` },
      }
    );
    assert.equal(approveRes.status, 200);
    const approvedJson = (await approveRes.json()) as {
      ok: boolean;
      order: { status: string; licenseKey: string };
    };
    assert.equal(approvedJson.order.status, 'approved');
    assert.match(approvedJson.order.licenseKey, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);

    // 11. The buyer can now retrieve their license and updated account proof.
    const paidMeRes = await fetch(`${baseUrl}/api/payment/orders/mine`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    const paidMe = (await paidMeRes.json()) as {
      ok: boolean;
      order: { status: string; licenseKey: string };
      account: { license: { key: string; computerId?: string | null } };
      hashSign: { signature: string };
    };
    assert.equal(paidMe.order.status, 'approved');
    assert.equal(paidMe.account.license.key, paidMe.order.licenseKey);
    assert.equal(paidMe.account.license.computerId, undefined);
    assert.ok(paidMe.hashSign.signature);

    // 11b. Once approved by admin, the user can download the Windows installer (302).
    const paidDownload = await fetch(`${baseUrl}/api/download/windows`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
      redirect: 'manual',
    });
    assert.equal(paidDownload.status, 302);
    assert.equal(
      paidDownload.headers.get('location'),
      'https://github.com/harzhe3n/syncrobyt/releases/latest/download/SyncroBytSetup.exe'
    );

    // 12. Repeated approval returns the original key, without issuing another one.
    const repeatedApproval = await fetch(
      `${baseUrl}/api/admin/orders/${orderJson.order.id}/approve`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` },
      }
    );
    const repeatedJson = (await repeatedApproval.json()) as {
      order: { licenseKey: string };
    };
    assert.equal(repeatedJson.order.licenseKey, approvedJson.order.licenseKey);

    // 13. Logout clears cookie.
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
  });
});

test('admin can create a free customer account without requiring a Computer ID', async () => {
  await withServer(async (baseUrl) => {
    const body = {
      fullName: 'Free Customer',
      email: 'free@example.com',
      password: 'temporary-password',
    };

    const denied = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(denied.status, 401);

    const invalidComputerId = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...body, computerId: 'not-an-id' }),
    });
    assert.equal(invalidComputerId.status, 400);

    const created = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    assert.equal(created.status, 201);
    const createdJson = (await created.json()) as {
      ok: boolean;
      account: {
        email: string;
        passwordHash?: string;
        license: {
          key: string;
          computerId: string;
          priceDisplay: string;
          purchasedAt: string;
        } | null;
      };
    };
    assert.equal(createdJson.ok, true);
    assert.equal(createdJson.account.email, 'free@example.com');
    assert.equal(createdJson.account.passwordHash, undefined);
    const freeLicense = createdJson.account.license;
    assert.ok(freeLicense);
    assert.match(freeLicense.key, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);
    assert.equal(freeLicense.computerId, undefined);
    assert.equal(freeLicense.priceDisplay, 'Free (admin grant)');
    assert.ok(Number.isFinite(Date.parse(freeLicense.purchasedAt)));

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: body.email, password: body.password }),
    });
    assert.equal(login.status, 200);
    const loginJson = (await login.json()) as {
      account: { license: { key: string; computerId?: string | null } | null };
    };
    assert.equal(loginJson.account.license?.key, createdJson.account.license?.key);
    assert.equal(loginJson.account.license?.computerId, undefined);

    const duplicate = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    assert.equal(duplicate.status, 409);
  });
});

test('admin can generate standalone activation codes and users can redeem them once', async () => {
  await withServer(async (baseUrl) => {
    const genRes = await fetch(`${baseUrl}/api/admin/codes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: 'Launch gift' }),
    });
    assert.equal(genRes.status, 201);
    const genJson = (await genRes.json()) as {
      ok: boolean;
      activatedAccount: boolean;
      code: { code: string; note: string; redeemedByEmail: string | null };
    };
    assert.equal(genJson.ok, true);
    assert.equal(genJson.activatedAccount, false);
    assert.match(genJson.code.code, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);
    assert.equal(genJson.code.redeemedByEmail, null);

    const listRes = await fetch(`${baseUrl}/api/admin/codes`, {
      headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { codes: Array<{ code: string }> };
    assert.equal(listJson.codes.length, 1);

    const u1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'User One',
        email: 'user1@syncrobyt.app',
        phone: '0750 222 3344',
        password: 'password123',
      }),
    });
    const { token: token1 } = (await u1.json()) as { token: string };

    const redeemRes = await fetch(`${baseUrl}/api/license/redeem`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token1}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: genJson.code.code }),
    });
    assert.equal(redeemRes.status, 200);
    const redeemJson = (await redeemRes.json()) as {
      ok: boolean;
      license: { key: string };
      account: { license: { key: string } };
      hashSign: { signature: string };
    };
    assert.equal(redeemJson.ok, true);
    assert.equal(redeemJson.license.key, genJson.code.code);
    assert.equal(redeemJson.account.license.key, genJson.code.code);
    assert.ok(redeemJson.hashSign.signature);

    // Second user cannot reuse the same code
    const u2 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'User Two',
        email: 'user2@syncrobyt.app',
        phone: '0750 333 4455',
        password: 'password123',
      }),
    });
    const { token: token2 } = (await u2.json()) as { token: string };

    const reuseRes = await fetch(`${baseUrl}/api/license/redeem`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token2}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: genJson.code.code }),
    });
    assert.equal(reuseRes.status, 409);

    // Admin can also generate a code directly for user2's email
    const directRes = await fetch(`${baseUrl}/api/admin/codes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'user2@syncrobyt.app', note: 'Direct FIB' }),
    });
    assert.equal(directRes.status, 201);
    const directJson = (await directRes.json()) as {
      activatedAccount: boolean;
      account: { license: { key: string } };
      code: { code: string };
    };
    assert.equal(directJson.activatedAccount, true);
    assert.equal(directJson.account.license.key, directJson.code.code);
  });
});

test('enforces strictly one signed-in desktop device per licensed account', async () => {
  await withServer(async (baseUrl) => {
    const createRes = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'Single Device Owner',
        email: 'owner@syncrobyt.app',
        password: 'password123',
      }),
    });
    assert.equal(createRes.status, 201);

    // 1. Device 1 signs in cleanly and locks the single device slot
    const dev1Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@syncrobyt.app',
        password: 'password123',
        deviceId: 'DEV-DEVICE000001',
        deviceName: 'Owner-PC',
      }),
    });
    assert.equal(dev1Res.status, 200);
    const dev1Json = (await dev1Res.json()) as {
      token: string;
      account: { activeDevice?: { deviceName: string } | null };
    };
    assert.equal(dev1Json.account.activeDevice?.deviceName, 'Owner-PC');

    // 2. Signing in from Device 2 with the same licensed account succeeds and signs out Device 1
    const dev2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@syncrobyt.app',
        password: 'password123',
        deviceId: 'DEV-DEVICE000002',
        deviceName: 'Friend-PC',
      }),
    });
    assert.equal(dev2Res.status, 200);
    const dev2Json = (await dev2Res.json()) as {
      token: string;
      replacedPreviousDevice: boolean;
      account: { activeDevice?: { deviceName: string } | null };
    };
    assert.equal(dev2Json.replacedPreviousDevice, true);
    assert.equal(dev2Json.account.activeDevice?.deviceName, 'Friend-PC');

    // 3. Device 1's active session is now signed out (401)
    const dev1Kicked = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${dev1Json.token}`,
        'X-Device-Id': 'DEV-DEVICE000001',
      },
    });
    assert.equal(dev1Kicked.status, 401);

    // 4. Copying Device 2's token to Device 1 also fails /auth/me check
    const stolenCheck = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${dev2Json.token}`,
        'X-Device-Id': 'DEV-DEVICE000001',
      },
    });
    assert.equal(stolenCheck.status, 401);

    // 5. Device 2 itself verifies cleanly
    const dev2Me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${dev2Json.token}`,
        'X-Device-Id': 'DEV-DEVICE000002',
      },
    });
    assert.equal(dev2Me.status, 200);

    // 6. Disconnecting the active device from web account invalidates Device 2's token
    const webLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@syncrobyt.app',
        password: 'password123',
      }),
    });
    assert.equal(webLogin.status, 200);
    const { token: webToken } = (await webLogin.json()) as { token: string };

    const disconnectRes = await fetch(`${baseUrl}/api/auth/device/signout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${webToken}` },
    });
    assert.equal(disconnectRes.status, 200);

    const dev2AfterDisconnect = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${dev2Json.token}`,
        'X-Device-Id': 'DEV-DEVICE000002',
      },
    });
    assert.equal(dev2AfterDisconnect.status, 401);

    // 7. Device 1 signs back in, then signs out cleanly via /api/auth/logout
    const dev1ReLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@syncrobyt.app',
        password: 'password123',
        deviceId: 'DEV-DEVICE000001',
        deviceName: 'Owner-PC',
      }),
    });
    assert.equal(dev1ReLogin.status, 200);
    const dev1ReJson = (await dev1ReLogin.json()) as { token: string };

    const logoutDev1 = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${dev1ReJson.token}`,
        'X-Device-Id': 'DEV-DEVICE000001',
      },
    });
    assert.equal(logoutDev1.status, 200);

    const dev1AfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${dev1ReJson.token}`,
        'X-Device-Id': 'DEV-DEVICE000001',
      },
    });
    assert.equal(dev1AfterLogout.status, 401);
  });
});

test('POST /api/license/activate requires sign-in, binds activation key to 1 PC, and kicks out main PC when reused', async () => {
  await withServer(async (baseUrl) => {
    // Unauthenticated activation attempt is rejected (401)
    const noAuth = await fetch(`${baseUrl}/api/license/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activationKey: 'SYNC-2026-0000-0000',
        deviceId: 'DEV-MAIN-PC-0001',
        deviceName: 'Main-PC',
      }),
    });
    assert.equal(noAuth.status, 401);

    // Create Main account with an issued license key
    const ownerRes = await fetch(`${baseUrl}/api/admin/accounts/free`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'Main Owner',
        email: 'main@syncrobyt.app',
        password: 'password123',
      }),
    });
    assert.equal(ownerRes.status, 201);
    const ownerData = (await ownerRes.json()) as { account: { license: { key: string } } };
    const sharedKey = ownerData.account.license.key;

    // Main PC signs in first (credentials check)
    const mainLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'main@syncrobyt.app', password: 'password123' }),
    });
    assert.equal(mainLogin.status, 200);
    const { token: mainAuthToken } = (await mainLogin.json()) as { token: string };

    // Fake activation key fails with 404
    const fakeKey = await fetch(`${baseUrl}/api/license/activate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mainAuthToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activationKey: 'SYNC-2026-FAKE-KEY1',
        deviceId: 'DEV-MAIN-PC-0001',
        deviceName: 'Main-PC',
      }),
    });
    assert.equal(fakeKey.status, 404);

    // Main PC applies the real activation key -> gets key-bound session token
    const mainAct = await fetch(`${baseUrl}/api/license/activate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mainAuthToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activationKey: sharedKey,
        deviceId: 'DEV-MAIN-PC-0001',
        deviceName: 'Main-PC',
      }),
    });
    assert.equal(mainAct.status, 200);
    const mainActJson = (await mainAct.json()) as {
      token: string;
      activationKey: string;
      kickedPreviousDevice: boolean;
    };
    assert.equal(mainActJson.activationKey, sharedKey);
    assert.equal(mainActJson.kickedPreviousDevice, false);

    // Main PC verifies active session cleanly
    const mainCheck1 = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${mainActJson.token}`,
        'X-Device-Id': 'DEV-MAIN-PC-0001',
      },
    });
    assert.equal(mainCheck1.status, 200);
    const mainCheck1Json = (await mainCheck1.json()) as { activeKey: string };
    assert.equal(mainCheck1Json.activeKey, sharedKey);

    // Another user registers on Friend-PC and applies the SAME activation key
    const friendReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Friend User',
        email: 'friend@syncrobyt.app',
        phone: '0750 444 5566',
        password: 'password123',
      }),
    });
    assert.equal(friendReg.status, 201);
    const { token: friendAuthToken } = (await friendReg.json()) as { token: string };

    const friendAct = await fetch(`${baseUrl}/api/license/activate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${friendAuthToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activationKey: sharedKey,
        deviceId: 'DEV-FRIEND-PC-02',
        deviceName: 'Friend-PC',
      }),
    });
    assert.equal(friendAct.status, 200);
    const friendActJson = (await friendAct.json()) as {
      token: string;
      kickedPreviousDevice: boolean;
      previousDeviceName: string;
    };
    assert.equal(friendActJson.kickedPreviousDevice, true);
    assert.equal(friendActJson.previousDeviceName, 'Main-PC');

    // Main PC is now kicked out (401) on its next /api/auth/me check!
    const mainKicked = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${mainActJson.token}`,
        'X-Device-Id': 'DEV-MAIN-PC-0001',
      },
    });
    assert.equal(mainKicked.status, 401);

    // Friend PC stays active (200)
    const friendCheck = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${friendActJson.token}`,
        'X-Device-Id': 'DEV-FRIEND-PC-02',
      },
    });
    assert.equal(friendCheck.status, 200);

    // Main PC re-applies the key -> kicks Friend PC out!
    const mainReclaim = await fetch(`${baseUrl}/api/license/activate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mainAuthToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activationKey: sharedKey,
        deviceId: 'DEV-MAIN-PC-0001',
        deviceName: 'Main-PC',
      }),
    });
    assert.equal(mainReclaim.status, 200);

    const friendKicked = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${friendActJson.token}`,
        'X-Device-Id': 'DEV-FRIEND-PC-02',
      },
    });
    assert.equal(friendKicked.status, 401);
  });
});
