import { ActivationCodeStore } from './activationCodes.ts';
import { formatIraqPhoneLocal } from './paymentConfig.ts';
import { PaymentOrder, PaymentOrderStore } from './paymentOrders.ts';

export interface TelegramBotConfig {
  botToken: string;
  adminChatIds: string[];
  configured: boolean;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number | string };
    from?: { id: number | string; username?: string; first_name?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number | string; username?: string; first_name?: string };
    message?: {
      message_id: number;
      chat: { id: number | string };
      text?: string;
    };
    data?: string;
  };
}

export interface TelegramBotDeps {
  config: TelegramBotConfig;
  orders: PaymentOrderStore;
  activationCodes: ActivationCodeStore;
  approveOrder: (
    order: PaymentOrder
  ) => { ok: true; order: PaymentOrder } | { ok: false; status: number; error: string };
  activateEmailDirect?: (
    email: string,
    note: string
  ) => { ok: true; code: string; phone?: string } | { ok: false; error: string };
  publishAppUpdate?: (input: {
    version: string;
    title?: string;
    notes: string;
  }) => { ok: true; version: string; title: string } | { ok: false; error: string };
  fetchImpl?: typeof fetch;
}

export function getTelegramBotConfig(
  env: NodeJS.ProcessEnv = process.env
): TelegramBotConfig {
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const rawIds = env.TELEGRAM_ADMIN_CHAT_ID?.trim() ?? '';
  const adminChatIds = rawIds
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^-?\d+$/.test(s));

  return {
    botToken,
    adminChatIds,
    configured: botToken.length > 0 && adminChatIds.length > 0,
  };
}

function isAuthorizedChat(chatId: number | string | undefined, allowed: string[]): boolean {
  if (chatId === undefined || chatId === null) return false;
  return allowed.includes(String(chatId));
}

function formatOrderStatus(status: PaymentOrder['status']): string {
  if (status === 'approved') return 'Activated';
  if (status === 'rejected') return 'Rejected';
  return 'Pending';
}

function formatOrderMessage(order: PaymentOrder, header = 'New SyncroByt Payment Request'): string {
  return [
    header,
    '',
    `Name: ${order.fullName}`,
    `Email: ${order.email}`,
    `Phone Number: ${formatIraqPhoneLocal(order.senderPhone)}`,
    `Amount: ${order.priceDisplay}`,
    `Reference: ${order.referenceCode}`,
    `Order ID: ${order.id}`,
    `Status: ${formatOrderStatus(order.status)}`,
    ...(order.status === 'pending' ? ['Wait Window: Up to 24 hours'] : []),
  ].join('\n');
}

function buildOrderKeyboard(orderId: string) {
  return {
    inline_keyboard: [
      [
        { text: 'Approve & Activate', callback_data: `approve:${orderId}` },
        { text: 'Reject', callback_data: `reject:${orderId}` },
      ],
    ],
  };
}

async function callTelegramApi(
  botToken: string,
  method: string,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; result?: unknown; description?: string }> {
  const res = await fetchImpl(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { ok: boolean; result?: unknown; description?: string };
}

export async function notifyAdminsOfOrder(
  order: PaymentOrder,
  config: TelegramBotConfig,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  if (!config.configured) return;

  const text = formatOrderMessage(order);
  const reply_markup = buildOrderKeyboard(order.id);

  await Promise.all(
    config.adminChatIds.map(async (chatId) => {
      try {
        const res = await callTelegramApi(
          config.botToken,
          'sendMessage',
          {
            chat_id: chatId,
            text,
            reply_markup,
          },
          fetchImpl
        );
        if (!res.ok) {
          console.error(
            `Telegram sendMessage to ${chatId} rejected:`,
            res.description ?? 'Unknown Telegram error'
          );
        }
      } catch (err) {
        console.error(`Failed to send Telegram notification to ${chatId}:`, err);
      }
    })
  );
}

export async function handleTelegramUpdate(
  update: TelegramUpdate,
  deps: TelegramBotDeps
): Promise<void> {
  const { config, orders, activationCodes, approveOrder, activateEmailDirect, publishAppUpdate } = deps;
  const fetchImpl = deps.fetchImpl ?? fetch;
  if (!config.configured) return;

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat.id ?? cq.from.id;
    if (!isAuthorizedChat(chatId, config.adminChatIds) && !isAuthorizedChat(cq.from.id, config.adminChatIds)) {
      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        { callback_query_id: cq.id, text: 'Unauthorized.', show_alert: true },
        fetchImpl
      );
      return;
    }

    const data = cq.data ?? '';
    const [action, orderId] = data.split(':', 2);
    if (!orderId || (action !== 'approve' && action !== 'reject')) {
      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        { callback_query_id: cq.id, text: 'Unknown action.' },
        fetchImpl
      );
      return;
    }

    const existing = orders.findById(orderId);
    if (!existing) {
      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        { callback_query_id: cq.id, text: 'Order not found.', show_alert: true },
        fetchImpl
      );
      return;
    }

    if (action === 'approve') {
      const approved = approveOrder(existing);
      if (!approved.ok) {
        await callTelegramApi(
          config.botToken,
          'answerCallbackQuery',
          { callback_query_id: cq.id, text: approved.error, show_alert: true },
          fetchImpl
        );
        return;
      }

      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        { callback_query_id: cq.id, text: 'Approved! Subscription activated.' },
        fetchImpl
      );

      if (cq.message) {
        await callTelegramApi(
          config.botToken,
          'editMessageText',
          {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            text: `${formatOrderMessage(approved.order, 'SyncroByt Subscription Activated')}\nLicense Key: ${approved.order.licenseKey ?? ''}`,
          },
          fetchImpl
        );
      }
      return;
    }

    try {
      const rejected = orders.reject(orderId);
      if (!rejected) {
        await callTelegramApi(
          config.botToken,
          'answerCallbackQuery',
          { callback_query_id: cq.id, text: 'Order not found.', show_alert: true },
          fetchImpl
        );
        return;
      }

      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        { callback_query_id: cq.id, text: 'Order rejected.' },
        fetchImpl
      );

      if (cq.message) {
        await callTelegramApi(
          config.botToken,
          'editMessageText',
          {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            text: formatOrderMessage(rejected, 'REJECTED — SyncroByt Payment Request'),
          },
          fetchImpl
        );
      }
    } catch (err) {
      await callTelegramApi(
        config.botToken,
        'answerCallbackQuery',
        {
          callback_query_id: cq.id,
          text: err instanceof Error ? err.message : 'Cannot reject order.',
          show_alert: true,
        },
        fetchImpl
      );
    }
    return;
  }

  if (update.message?.text) {
    const chatId = update.message.chat.id;
    if (!isAuthorizedChat(chatId, config.adminChatIds)) {
      console.warn(`Ignored Telegram command from unauthorized chat ID: ${chatId}`);
      return;
    }

    const text = update.message.text.trim();
    const firstToken = text.split(/\s+/)[0] ?? '';
    const command = firstToken.split('@')[0].toLowerCase();
    if (command === '/start' || command === '/help') {
      await callTelegramApi(
        config.botToken,
        'sendMessage',
        {
          chat_id: chatId,
          text: [
            'SyncroByt Admin Bot',
            '',
            '/pending — list pending payment orders',
            '/code — generate a standalone activation code',
            '/code user@email.com — activate an account directly',
            '/notify 2.1.0 | Release notes — push update notification to all apps',
          ].join('\n'),
        },
        fetchImpl
      );
      return;
    }

    if (command === '/pending') {
      const pending = orders.list().filter((o) => o.status === 'pending');
      if (pending.length === 0) {
        await callTelegramApi(
          config.botToken,
          'sendMessage',
          { chat_id: chatId, text: 'No pending payment requests right now.' },
          fetchImpl
        );
        return;
      }

      for (const order of pending.slice(0, 10)) {
        await callTelegramApi(
          config.botToken,
          'sendMessage',
          {
            chat_id: chatId,
            text: formatOrderMessage(order, 'Pending SyncroByt Payment Request'),
            reply_markup: buildOrderKeyboard(order.id),
          },
          fetchImpl
        );
      }
      return;
    }

    if (command === '/code') {
      const targetEmail = text.slice(firstToken.length).trim();
      if (targetEmail && activateEmailDirect) {
        const res = activateEmailDirect(targetEmail, 'Telegram admin bot');
        await callTelegramApi(
          config.botToken,
          'sendMessage',
          {
            chat_id: chatId,
            text: res.ok
              ? [
                  `Activated ${targetEmail}`,
                  ...(res.phone ? [`Phone Number: ${res.phone}`] : []),
                  'Status: Activated',
                  `Code: ${res.code}`,
                ].join('\n')
              : `Failed: ${res.error}`,
          },
          fetchImpl
        );
        return;
      }

      const generated = activationCodes.generate({ note: 'Telegram admin bot' });
      await callTelegramApi(
        config.botToken,
        'sendMessage',
        {
          chat_id: chatId,
          text: `Generated Activation Code:\n${generated.code}`,
        },
        fetchImpl
      );
      return;
    }

    if ((command === '/notify' || command === '/update') && publishAppUpdate) {
      const payload = text.slice(firstToken.length).trim();
      const parts = payload.split('|').map((s) => s.trim()).filter(Boolean);
      if (parts.length < 2) {
        await callTelegramApi(
          config.botToken,
          'sendMessage',
          {
            chat_id: chatId,
            text: 'Usage:\n/notify 2.1.0 | Christmas theme & 5 new styles\n(or /notify 2.1.0 | Custom Title | Release notes)',
          },
          fetchImpl
        );
        return;
      }
      const [version, second, third] = parts;
      const title = third ? second : undefined;
      const notes = third ? third : second;
      const res = publishAppUpdate({ version, title, notes });
      await callTelegramApi(
        config.botToken,
        'sendMessage',
        {
          chat_id: chatId,
          text: res.ok
            ? `App update notification published!\nVersion: v${res.version}\nTitle: ${res.title}\nAll desktop apps will notify users automatically.`
            : `Failed to publish update: ${res.error}`,
        },
        fetchImpl
      );
    }
  }
}

export function startTelegramBotPolling(deps: TelegramBotDeps): () => void {
  if (!deps.config.configured) {
    return () => {};
  }

  let stopped = false;
  let offset = 0;

  const loop = async () => {
    while (!stopped) {
      try {
        const res = await callTelegramApi(
          deps.config.botToken,
          'getUpdates',
          { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] },
          deps.fetchImpl
        );
        if (res.ok && Array.isArray(res.result)) {
          for (const raw of res.result as TelegramUpdate[]) {
            if (typeof raw.update_id === 'number' && raw.update_id >= offset) {
              offset = raw.update_id + 1;
            }
            await handleTelegramUpdate(raw, deps);
          }
        } else if (!res.ok && !stopped) {
          console.error('Telegram getUpdates rejected:', res.description ?? 'Unknown error');
          await new Promise((r) => setTimeout(r, 3000));
        }
      } catch (err) {
        if (!stopped) {
          console.error('Telegram polling error:', err);
          await new Promise((r) => setTimeout(r, 4000));
        }
      }
    }
  };

  void loop();
  return () => {
    stopped = true;
  };
}
