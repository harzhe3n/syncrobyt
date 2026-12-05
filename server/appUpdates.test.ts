import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AppUpdateStore, compareVersionStrings, parseVersionTuple } from './appUpdates.ts';
import { ActivationCodeStore } from './activationCodes.ts';
import { createServerApp } from './app.ts';
import { ProcessedFibTxStore } from './fibPayment.ts';
import { KeyLeaseStore } from './keyLeases.ts';
import { PaymentOrderStore } from './paymentOrders.ts';
import { handleTelegramUpdate } from './telegramBot.ts';
import { UserStore } from './userStore.ts';

const TEST_SECRET = 'test-syncrobyt-hmac-secret-0123456789abcdef';
const TEST_ADMIN_SECRET = 'test-syncrobyt-admin-secret-0123456789abcdef';

test('parseVersionTuple and compareVersionStrings compare semantic versions accurately', () => {
  assert.deepEqual(parseVersionTuple('v2.1.0'), [2, 1, 0, 0]);
  assert.deepEqual(parseVersionTuple('2.0.1'), [2, 0, 1, 0]);
  assert.equal(parseVersionTuple('bad'), null);
  assert.equal(compareVersionStrings('2.1.0', '2.0.1'), 1);
  assert.equal(compareVersionStrings('2.0.1', '2.0.1'), 0);
  assert.equal(compareVersionStrings('1.9.9', '2.0.0'), -1);
});

test('app update notification endpoints serve live manifest and notify older app versions', async () => {
  const appUpdates = new AppUpdateStore(null, {
    id: 'upd_initial',
    version: '2.0.1',
    title: 'SyncroByt v2.0.1',
    notes: 'Initial stable release.',
    url: 'https://syncrobyt.com/api/download/windows',
    sha256: '',
    size: 0,
    channel: 'stable',
    minVersion: null,
    published: '2026-12-03T20:30:00Z',
    notify: true,
  });

  const app = createServerApp({
    store: new UserStore(null),
    orders: new PaymentOrderStore(null),
    processedFibStore: new ProcessedFibTxStore(null),
    activationCodes: new ActivationCodeStore(null),
    appUpdates,
    keyLeases: new KeyLeaseStore(null),
    secret: TEST_SECRET,
    adminSecret: TEST_ADMIN_SECRET,
    serveStatic: false,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Before publish: app on 2.0.1 has no update
    const beforeRes = await fetch(`${baseUrl}/api/app/notifications?version=2.0.1`);
    assert.equal(beforeRes.status, 200);
    const beforeData = (await beforeRes.json()) as { hasUpdate: boolean; notifications: unknown[] };
    assert.equal(beforeData.hasUpdate, false);
    assert.equal(beforeData.notifications.length, 0);

    // 2. Unauthorized publish is rejected
    const unauth = await fetch(`${baseUrl}/api/admin/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '2.2.0', notes: 'Should fail' }),
    });
    assert.equal(unauth.status, 401);

    // 3. Admin publishes new v2.2.0 Christmas update
    const pubRes = await fetch(`${baseUrl}/api/admin/updates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TEST_ADMIN_SECRET}`,
      },
      body: JSON.stringify({
        version: '2.2.0',
        title: 'Christmas Update',
        notes: 'Christmas Glow style and festive theme.',
      }),
    });
    assert.equal(pubRes.status, 201);

    // 4. Desktop app polling /updates/latest.json sees 2.2.0 immediately
    const manifestRes = await fetch(`${baseUrl}/updates/latest.json`);
    assert.equal(manifestRes.status, 200);
    const manifest = (await manifestRes.json()) as { version: string; title: string; notes: string };
    assert.equal(manifest.version, '2.2.0');
    assert.equal(manifest.title, 'Christmas Update');
    assert.equal(manifest.notes, 'Christmas Glow style and festive theme.');

    // 5. Desktop app polling /api/app/notifications?version=2.0.1 receives update notification + full inbox history
    const notifRes = await fetch(`${baseUrl}/api/app/notifications?version=2.0.1`);
    assert.equal(notifRes.status, 200);
    const notifData = (await notifRes.json()) as {
      hasUpdate: boolean;
      notifications: Array<{ version: string; title: string; message: string }>;
      inbox: Array<{ id: string; version: string; title: string; message: string; isUpdate: boolean }>;
    };
    assert.equal(notifData.hasUpdate, true);
    assert.equal(notifData.notifications.length, 1);
    assert.equal(notifData.notifications[0].version, '2.2.0');
    assert.equal(notifData.notifications[0].title, 'Christmas Update');
    assert.equal(notifData.inbox.length, 2);
    assert.equal(notifData.inbox[0].version, '2.2.0');
    assert.equal(notifData.inbox[0].isUpdate, true);
    assert.equal(notifData.inbox[1].version, '2.0.1');
    assert.equal(notifData.inbox[1].isUpdate, false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Telegram /notify command publishes an app update notification', async () => {
  const appUpdates = new AppUpdateStore(null);
  const sent: Array<{ method: string; body: Record<string, unknown> }> = [];

  await handleTelegramUpdate(
    {
      update_id: 901,
      message: {
        message_id: 1,
        chat: { id: 12345 },
        text: '/notify 2.3.0 | Holiday Pack | New snow effects and bug fixes',
      },
    },
    {
      config: { botToken: 'test-token', adminChatIds: ['12345'], configured: true },
      orders: new PaymentOrderStore(null),
      activationCodes: new ActivationCodeStore(null),
      approveOrder: () => ({ ok: false, status: 404, error: 'unused' }),
      publishAppUpdate: (input) => {
        const res = appUpdates.publish(input);
        return res.ok
          ? { ok: true, version: res.release.version, title: res.release.title }
          : { ok: false, error: res.error };
      },
      fetchImpl: (async (url, init) => {
        const method = String(url).split('/').pop() ?? '';
        sent.push({ method, body: JSON.parse(String(init?.body ?? '{}')) });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch,
    }
  );

  assert.equal(appUpdates.getLatest().version, '2.3.0');
  assert.equal(appUpdates.getLatest().title, 'Holiday Pack');
  assert.equal(appUpdates.getLatest().notes, 'New snow effects and bug fixes');
  assert.equal(sent.length, 1);
  assert.match(String(sent[0].body.text), /v2\.3\.0/);
});
