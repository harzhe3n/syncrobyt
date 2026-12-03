import test from 'node:test';
import assert from 'node:assert/strict';
import { ActivationCodeStore } from './activationCodes.ts';
import { PaymentOrderStore } from './paymentOrders.ts';
import {
  getTelegramBotConfig,
  handleTelegramUpdate,
  notifyAdminsOfOrder,
} from './telegramBot.ts';
import { generateServerLicenseKey, UserStore } from './userStore.ts';

test('getTelegramBotConfig parses token and multiple admin chat IDs', () => {
  const cfg = getTelegramBotConfig({
    TELEGRAM_BOT_TOKEN: '123456:ABC-DEF',
    TELEGRAM_ADMIN_CHAT_ID: '111222, -100333444',
  });
  assert.equal(cfg.configured, true);
  assert.equal(cfg.botToken, '123456:ABC-DEF');
  assert.deepEqual(cfg.adminChatIds, ['111222', '-100333444']);

  const empty = getTelegramBotConfig({});
  assert.equal(empty.configured, false);
});

test('Telegram bot notifies admin, ignores strangers, approves pending orders, and generates codes', async () => {
  const userStore = new UserStore(null);
  const reg = userStore.register({
    fullName: 'Ari Karim',
    email: 'ari@syncrobyt.app',
    phone: '0750 111 2233',
    password: 'password123',
  });
  assert.ok(reg.account);

  const orders = new PaymentOrderStore(null);
  const order = orders.create({
    userId: reg.account.id,
    fullName: reg.account.fullName,
    email: reg.account.email,
    computerId: null,
    senderPhone: '7501112233',
    priceDisplay: '$3 / 3,900 IQD',
  });

  const activationCodes = new ActivationCodeStore(null);
  const apiCalls: Array<{ url: string; body: Record<string, unknown> }> = [];

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    apiCalls.push({ url, body });
    return new Response(JSON.stringify({ ok: true, result: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const config = getTelegramBotConfig({
    TELEGRAM_BOT_TOKEN: '999:TESTTOKEN',
    TELEGRAM_ADMIN_CHAT_ID: '777777',
  });

  // 1. Outgoing notification includes inline approve/reject buttons
  await notifyAdminsOfOrder(order, config, mockFetch);
  assert.equal(apiCalls.length, 1);
  assert.ok(apiCalls[0].url.endsWith('/sendMessage'));
  assert.equal(apiCalls[0].body.chat_id, '777777');
  assert.match(String(apiCalls[0].body.text), new RegExp(order.referenceCode));
  assert.match(String(apiCalls[0].body.text), /Phone Number: 07501112233/);
  assert.match(String(apiCalls[0].body.text), /Status: Pending/);

  const deps = {
    config,
    orders,
    activationCodes,
    approveOrder: (target: typeof order) => {
      const key = generateServerLicenseKey();
      const attached = userStore.attachLicenseWithKey(target.userId, null, key, target.priceDisplay);
      if (!attached.ok || !attached.license) {
        return { ok: false as const, status: attached.status, error: attached.error ?? 'Failed' };
      }
      const approved = orders.approve(target.id, attached.license.key)!;
      return { ok: true as const, order: approved };
    },
    fetchImpl: mockFetch,
  };

  // 2. Stranger cannot approve
  await handleTelegramUpdate(
    {
      update_id: 1,
      callback_query: {
        id: 'cb_unauth',
        from: { id: 888888 },
        message: { message_id: 10, chat: { id: 888888 } },
        data: `approve:${order.id}`,
      },
    },
    deps
  );
  assert.equal(orders.findById(order.id)?.status, 'pending');

  // 3. Admin approves via inline button -> order approved & license attached
  await handleTelegramUpdate(
    {
      update_id: 2,
      callback_query: {
        id: 'cb_ok',
        from: { id: 777777 },
        message: { message_id: 10, chat: { id: 777777 } },
        data: `approve:${order.id}`,
      },
    },
    deps
  );
  const approvedOrder = orders.findById(order.id);
  assert.equal(approvedOrder?.status, 'approved');
  assert.match(approvedOrder?.licenseKey ?? '', /^SYNC-2026-/);
  assert.equal(userStore.findById(reg.account.id)?.license?.key, approvedOrder?.licenseKey);
  const editedCall = apiCalls.find((c) => c.url.endsWith('/editMessageText'));
  assert.ok(editedCall);
  assert.match(String(editedCall.body.text), /Phone Number: 07501112233/);
  assert.match(String(editedCall.body.text), /Status: Activated/);

  // 4. Admin can generate an activation code from /code command
  const beforeCalls = apiCalls.length;
  await handleTelegramUpdate(
    {
      update_id: 3,
      message: { message_id: 11, chat: { id: 777777 }, text: '/code' },
    },
    deps
  );
  assert.equal(apiCalls.length, beforeCalls + 1);
  assert.match(String(apiCalls.at(-1)?.body.text), /SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}/);
});
