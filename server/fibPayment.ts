import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sha256Hex, verifyHashSign } from './authCrypto.ts';
import { normalizeIraqPhone, PublicPaymentConfig } from './paymentConfig.ts';
import { PaymentOrder, PaymentOrderStore } from './paymentOrders.ts';

export interface ParsedFibNotification {
  isIncoming: boolean;
  amountUsd: number | null;
  amountIqd: number | null;
  meetsAmount: boolean;
  referenceCode: string | null;
  phones: string[];
  reason?: string;
}

export interface FibWebhookInput {
  message: string;
  sender?: string;
  transactionId?: string;
  receivedAt?: string;
}

interface PersistedProcessedTx {
  processedHashes: string[];
}

const INCOMING_KEYWORDS = [
  'received',
  'credited',
  'deposit',
  'incoming',
  'transfer from',
  'sent you',
  'استلام',
  'تم استلام',
  'ايداع',
  'إيداع',
  'وصل',
  'حوالة واردة',
  'گەیشت',
  'بۆت هات',
  'وەرگرت',
];

const OUTGOING_OR_IGNORE_KEYWORDS = [
  'debited',
  'withdrawn',
  'you sent',
  'transferred to',
  'purchase at',
  'otp',
  'verification code',
  'one-time password',
  'passcode',
  'تم خصم',
  'تم ارسال',
  'تم إرسال',
  'تم تحويل',
  'رمز التحقق',
  'كود التحقق',
  'نێردرا',
  'کۆدی',
];

export function normalizeDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/\u066C/g, ',')
    .replace(/\u066B/g, '.');
}

export function extractIraqPhones(text: string): string[] {
  const normalized = normalizeDigits(text);
  const matches =
    normalized.match(
      /(?:\+?964|00964|0)?[\s-]*7[0-9]{2}[\s-]*[0-9]{3}[\s-]*[0-9]{4}/g
    ) ?? [];
  const unique = new Set<string>();
  for (const m of matches) {
    const phone = normalizeIraqPhone(m);
    if (phone) unique.add(phone);
  }
  return [...unique];
}

export function parseFibNotification(
  rawText: string,
  minUsd: number = 3,
  minIqd: number = 3900
): ParsedFibNotification {
  const text = normalizeDigits(rawText || '').trim();
  const lower = text.toLowerCase();

  if (!text) {
    return {
      isIncoming: false,
      amountUsd: null,
      amountIqd: null,
      meetsAmount: false,
      referenceCode: null,
      phones: [],
      reason: 'Empty notification.',
    };
  }

  for (const bad of OUTGOING_OR_IGNORE_KEYWORDS) {
    if (lower.includes(bad)) {
      return {
        isIncoming: false,
        amountUsd: null,
        amountIqd: null,
        meetsAmount: false,
        referenceCode: null,
        phones: [],
        reason: `Ignored non-incoming keyword: ${bad}`,
      };
    }
  }

  const hasIncomingKeyword = INCOMING_KEYWORDS.some((kw) => lower.includes(kw));

  let amountUsd: number | null = null;
  const usdMatch =
    text.match(/(?:\$|usd|usdt|دولار|دۆلار)\s*([0-9]+(?:[.,][0-9]{1,2})?)/i) ??
    text.match(/([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:\$|usd|usdt|دولار|دۆلار)/i);
  if (usdMatch?.[1]) {
    const parsed = Number(usdMatch[1].replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      amountUsd = parsed;
    }
  }

  let amountIqd: number | null = null;
  const iqdMatch =
    text.match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,8})\s*(?:iqd|dinars?|د\.ع|دينار|دینار)/i) ??
    text.match(/(?:iqd|dinars?|د\.ع|دينار|دینار)\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,8})/i);
  if (iqdMatch?.[1]) {
    const parsed = Number(iqdMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      amountIqd = parsed;
    }
  }

  const meetsAmount =
    (amountUsd !== null && amountUsd >= minUsd) ||
    (amountIqd !== null && amountIqd >= minIqd);

  // Match SBxxxx reference code (6 chars), avoiding SB-XXXX Computer IDs
  const refMatch = text.match(/\b(SB[A-Z0-9]{4,6})\b(?!-)/i);
  const referenceCode = refMatch ? refMatch[1].toUpperCase() : null;
  const phones = extractIraqPhones(text);

  if (!hasIncomingKeyword) {
    return {
      isIncoming: false,
      amountUsd,
      amountIqd,
      meetsAmount,
      referenceCode,
      phones,
      reason: 'Missing incoming transfer keyword.',
    };
  }

  return {
    isIncoming: true,
    amountUsd,
    amountIqd,
    meetsAmount,
    referenceCode,
    phones,
  };
}

export function verifyFibWebhookAuth(
  rawBody: string,
  headers: { signature?: string; secretHeader?: string; authorization?: string },
  secret: string
): boolean {
  if (!secret || secret.length < 16) return false;

  if (headers.signature) {
    const sig = headers.signature.replace(/^sha256=/i, '').trim();
    const hmacHex = crypto
      .createHmac('sha256', secret)
      .update(rawBody, 'utf8')
      .digest('hex');
    try {
      const a = Buffer.from(sig, 'hex');
      const b = Buffer.from(hmacHex, 'hex');
      if (a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    } catch {
      // Fall through to base64url check
    }
    if (verifyHashSign(rawBody, sig, secret)) {
      return true;
    }
  }

  const bearer = headers.authorization?.startsWith('Bearer ')
    ? headers.authorization.slice(7).trim()
    : '';
  const direct = headers.secretHeader?.trim() || bearer;
  if (!direct) return false;

  const actualBuf = Buffer.from(direct, 'utf8');
  const expectedBuf = Buffer.from(secret, 'utf8');
  return (
    actualBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(actualBuf, expectedBuf)
  );
}

export class ProcessedFibTxStore {
  private readonly filePath: string | null;
  private processedHashes = new Set<string>();

  constructor(filePath?: string | null) {
    if (filePath === null) {
      this.filePath = null;
    } else {
      this.filePath =
        filePath ?? path.resolve(process.cwd(), '.data', 'fib-processed.json');
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedProcessedTx>;
      if (Array.isArray(parsed.processedHashes)) {
        this.processedHashes = new Set(parsed.processedHashes);
      }
    } catch {
      this.processedHashes = new Set();
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify(
        { processedHashes: [...this.processedHashes].slice(-1000) } satisfies PersistedProcessedTx,
        null,
        2
      ),
      { encoding: 'utf8', mode: 0o600 }
    );
    fs.renameSync(tmpPath, this.filePath);
  }

  computeHash(input: FibWebhookInput): string {
    const seed = input.transactionId?.trim()
      ? `tx:${input.transactionId.trim()}`
      : `msg:${normalizeDigits(input.message).trim()}|${input.receivedAt?.trim() ?? ''}`;
    return sha256Hex(seed);
  }

  has(txHash: string): boolean {
    return this.processedHashes.has(txHash);
  }

  markProcessed(txHash: string): void {
    this.processedHashes.add(txHash);
    this.saveToDisk();
  }
}

export function matchPendingFibOrder(
  input: FibWebhookInput,
  orders: PaymentOrderStore,
  paymentConfig: Pick<PublicPaymentConfig, 'amountUsd' | 'amountIqd'> & {
    receiverPhone?: string;
  },
  processedStore: ProcessedFibTxStore
): {
  matched: boolean;
  reason?: string;
  txHash: string;
  order?: PaymentOrder;
} {
  const txHash = processedStore.computeHash(input);
  if (processedStore.has(txHash)) {
    return {
      matched: false,
      reason: 'Duplicate FIB notification ignored.',
      txHash,
    };
  }

  const parsed = parseFibNotification(
    input.message,
    paymentConfig.amountUsd,
    paymentConfig.amountIqd
  );
  if (!parsed.isIncoming) {
    return {
      matched: false,
      reason: parsed.reason ?? 'Notification is not an incoming transfer.',
      txHash,
    };
  }
  if (!parsed.meetsAmount) {
    return {
      matched: false,
      reason: `Transfer amount is below required $${paymentConfig.amountUsd} / ${paymentConfig.amountIqd} IQD.`,
      txHash,
    };
  }

  const receiverNorm = normalizeIraqPhone(paymentConfig.receiverPhone);
  const candidatePhones = parsed.phones.filter((p) => p !== receiverNorm);
  const senderNorm = normalizeIraqPhone(input.sender);
  if (senderNorm && senderNorm !== receiverNorm && !candidatePhones.includes(senderNorm)) {
    candidatePhones.push(senderNorm);
  }

  const pendingOrders = orders.list().filter((o) => o.status === 'pending');

  let matchedOrder: PaymentOrder | undefined;
  if (parsed.referenceCode) {
    matchedOrder = pendingOrders.find(
      (o) => o.referenceCode.toUpperCase() === parsed.referenceCode
    );
  }
  if (!matchedOrder && candidatePhones.length > 0) {
    // orders.list() is sorted newest-first; match the pending order with the sender's phone
    matchedOrder = pendingOrders.find((o) => candidatePhones.includes(o.senderPhone));
  }

  if (!matchedOrder) {
    return {
      matched: false,
      reason: 'No pending payment request matched this reference code or sender phone.',
      txHash,
    };
  }

  return {
    matched: true,
    txHash,
    order: matchedOrder,
  };
}
