import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createServerApp } from './app.ts';
import {
  parseFibNotification,
  ProcessedFibTxStore,
  verifyFibWebhookAuth,
} from './fibPayment.ts';
import { KeyLeaseStore } from './keyLeases.ts';
import { PaymentOrderStore } from './paymentOrders.ts';
import { UserStore } from './userStore.ts';

const TEST_SECRET = 'test-syncrobyt-hmac-secret-0123456789abcdef';
const TEST_ADMIN_SECRET = 'test-syncrobyt-admin-secret-0123456789abcdef';
const TEST_WEBHOOK_SECRET = 'test-fib-webhook-secret-0123456789abcdef';

async function withServer(
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const store = new UserStore(null);
  const app = createServerApp({
    store,
    orders: new PaymentOrderStore(null),
    processedFibStore: new ProcessedFibTxStore(null),
    keyLeases: new KeyLeaseStore(null),
    secret: TEST_SECRET,
    adminSecret: TEST_ADMIN_SECRET,
    fibWebhookSecret: TEST_WEBHOOK_SECRET,
    paymentConfig: {
      provider: 'FIB',
      receiverPhone: '+964 751 532 3868',
      amountUsd: 3,
      amountIqd: 3900,
      priceDisplay: '$3 / 3,900 IQD',
      configured: true,
    },
    licenseKeyGenerator: (computerId) => `AUTO-KEY-${computerId}`,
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

test('parseFibNotification parses English, Arabic, and Kurdish incoming transfers and rejects debits/OTPs', () => {
  const usd = parseFibNotification('You received $3.00 from 0750 111 2233. Note: SB7K9M');
  assert.equal(usd.isIncoming, true);
  assert.equal(usd.amountUsd, 3);
  assert.equal(usd.meetsAmount, true);
  assert.equal(usd.referenceCode, 'SB7K9M');
  assert.deepEqual(usd.phones, ['7501112233']);

  const arabic = parseFibNotification('تم استلام مبلغ ٤٬٠٠٠ دينار من ٠٧٧٠١٢٣٤٥٦٧');
  assert.equal(arabic.isIncoming, true);
  assert.equal(arabic.amountIqd, 4000);
  assert.equal(arabic.meetsAmount, true);
  assert.deepEqual(arabic.phones, ['7701234567']);

  const kurdish = parseFibNotification('بڕی 4,000 دینار بۆت هات لە +964 750 222 3344');
  assert.equal(kurdish.isIncoming, true);
  assert.equal(kurdish.amountIqd, 4000);
  assert.equal(kurdish.meetsAmount, true);
  assert.deepEqual(kurdish.phones, ['7502223344']);

  const lowAmount = parseFibNotification('You received 1,000 IQD from 07501112233');
  assert.equal(lowAmount.isIncoming, true);
  assert.equal(lowAmount.meetsAmount, false);

  const outgoing = parseFibNotification('You sent $3.00 to 07515323868');
  assert.equal(outgoing.isIncoming, false);

  const otp = parseFibNotification('Your FIB verification code is 492011. Received $3');
  assert.equal(otp.isIncoming, false);
});

test('verifyFibWebhookAuth validates HMAC-SHA256 signatures and Bearer secret', () => {
  const raw = JSON.stringify({ message: 'You received $3 from 07501112233' });
  const sigHex = crypto
    .createHmac('sha256', TEST_WEBHOOK_SECRET)
    .update(raw, 'utf8')
    .digest('hex');

  assert.equal(
    verifyFibWebhookAuth(raw, { signature: `sha256=${sigHex}` }, TEST_WEBHOOK_SECRET),
    true
  );
  assert.equal(
    verifyFibWebhookAuth(`${raw} `, { signature: sigHex }, TEST_WEBHOOK_SECRET),
    false
  );
  assert.equal(
    verifyFibWebhookAuth(raw, { authorization: `Bearer ${TEST_WEBHOOK_SECRET}` }, TEST_WEBHOOK_SECRET),
    true
  );
  assert.equal(
    verifyFibWebhookAuth(raw, { authorization: 'Bearer wrong-secret' }, TEST_WEBHOOK_SECRET),
    false
  );
});

test('POST /api/payment/fib/webhook automatically approves matching pending order without admin', async () => {
  await withServer(async (baseUrl) => {
    // 1. Register user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Dara Ahmed',
        email: 'dara@syncrobyt.app',
        phone: '0750 888 9900',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token } = (await regRes.json()) as { token: string };

    // 2. Create pending FIB order (no Computer ID needed)
    const orderRes = await fetch(`${baseUrl}/api/payment/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        senderPhone: '0750 888 9900',
      }),
    });
    assert.equal(orderRes.status, 201);
    const { order } = (await orderRes.json()) as {
      order: { id: string; referenceCode: string; status: string };
    };
    assert.equal(order.status, 'pending');

    // 3. Reject unsigned/wrong webhook request
    const badWebhook = await fetch(`${baseUrl}/api/payment/fib/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer invalid-secret',
      },
      body: JSON.stringify({ message: `You received $3 note ${order.referenceCode}` }),
    });
    assert.equal(badWebhook.status, 401);

    // 4. Valid HMAC-signed FIB incoming SMS notification (matched by sender phone even without note)
    const payloadStr = JSON.stringify({
      message: 'FIB: You received 4,000 IQD from 07508889900 to +9647515323868',
      transactionId: 'fib_tx_9001',
    });
    const sig = crypto
      .createHmac('sha256', TEST_WEBHOOK_SECRET)
      .update(payloadStr, 'utf8')
      .digest('hex');

    const okWebhook = await fetch(`${baseUrl}/api/payment/fib/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fib-signature': `sha256=${sig}`,
      },
      body: payloadStr,
    });
    assert.equal(okWebhook.status, 200);
    const webhookJson = (await okWebhook.json()) as {
      ok: boolean;
      matched: boolean;
      orderId: string;
      licenseKey: string;
    };
    assert.equal(webhookJson.ok, true);
    assert.equal(webhookJson.matched, true);
    assert.equal(webhookJson.orderId, order.id);
    assert.match(webhookJson.licenseKey, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);

    // 5. Duplicate notification replay is ignored
    const replayWebhook = await fetch(`${baseUrl}/api/payment/fib/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fib-signature': `sha256=${sig}`,
      },
      body: payloadStr,
    });
    assert.equal(replayWebhook.status, 200);
    const replayJson = (await replayWebhook.json()) as { matched: boolean; reason: string };
    assert.equal(replayJson.matched, false);

    // 6. Buyer polling /api/payment/orders/mine sees approved + key automatically
    const mineRes = await fetch(`${baseUrl}/api/payment/orders/mine`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(mineRes.status, 200);
    const mineJson = (await mineRes.json()) as {
      order: { status: string; licenseKey: string };
      account: { license: { key: string } };
    };
    assert.equal(mineJson.order.status, 'approved');
    assert.equal(mineJson.order.licenseKey, webhookJson.licenseKey);
    assert.equal(mineJson.account.license.key, webhookJson.licenseKey);
  });
});
