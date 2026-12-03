import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type PaymentOrderStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentOrder {
  id: string;
  referenceCode: string;
  userId: string;
  fullName: string;
  email: string;
  computerId?: string | null;
  senderPhone: string;
  priceDisplay: string;
  createdAt: string;
  status: PaymentOrderStatus;
  reviewedAt: string | null;
  licenseKey: string | null;
}

interface PersistedPaymentOrders {
  orders: PaymentOrder[];
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createReferenceCode(): string {
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (const byte of bytes) {
    suffix += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  }
  return `SB${suffix}`;
}

export class PaymentOrderStore {
  private readonly filePath: string | null;
  private orders: PaymentOrder[] = [];

  constructor(filePath?: string | null) {
    this.filePath =
      filePath === null
        ? null
        : filePath ?? path.resolve(process.cwd(), '.data', 'payment-orders.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;

    const raw = fs.readFileSync(this.filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedPaymentOrders>;
    if (!Array.isArray(parsed.orders)) {
      throw new Error(`Invalid payment order store format at ${this.filePath}.`);
    }
    this.orders = parsed.orders;
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const directory = path.dirname(this.filePath);
    fs.mkdirSync(directory, { recursive: true });
    const temporaryPath = `${this.filePath}.tmp`;
    fs.writeFileSync(
      temporaryPath,
      JSON.stringify({ orders: this.orders } satisfies PersistedPaymentOrders, null, 2),
      { encoding: 'utf8', mode: 0o600 }
    );
    fs.renameSync(temporaryPath, this.filePath);
  }

  create(
    input: Omit<
      PaymentOrder,
      'id' | 'referenceCode' | 'createdAt' | 'status' | 'reviewedAt' | 'licenseKey'
    >
  ): PaymentOrder {
    let referenceCode = createReferenceCode();
    while (this.orders.some((order) => order.referenceCode === referenceCode)) {
      referenceCode = createReferenceCode();
    }

    const order: PaymentOrder = {
      ...input,
      id: `ord_${crypto.randomUUID()}`,
      referenceCode,
      createdAt: new Date().toISOString(),
      status: 'pending',
      reviewedAt: null,
      licenseKey: null,
    };
    this.orders.push(order);
    this.saveToDisk();
    return order;
  }

  findById(id: string): PaymentOrder | null {
    return this.orders.find((order) => order.id === id) ?? null;
  }

  findPendingForUser(userId: string): PaymentOrder | null {
    return [...this.orders]
      .reverse()
      .find((order) => order.userId === userId && order.status === 'pending') ?? null;
  }

  updatePendingSenderPhone(id: string, senderPhone: string): PaymentOrder | null {
    const order = this.findById(id);
    if (!order || order.status !== 'pending') return null;
    order.senderPhone = senderPhone;
    this.saveToDisk();
    return order;
  }

  latestForUser(userId: string): PaymentOrder | null {
    return [...this.orders]
      .reverse()
      .find((order) => order.userId === userId) ?? null;
  }

  list(): PaymentOrder[] {
    return [...this.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  approve(id: string, licenseKey: string): PaymentOrder | null {
    const order = this.findById(id);
    if (!order) return null;
    if (order.status === 'approved') return order;
    if (order.status !== 'pending') {
      throw new Error('Only pending payment orders can be approved.');
    }
    order.status = 'approved';
    order.reviewedAt = new Date().toISOString();
    order.licenseKey = licenseKey;
    this.saveToDisk();
    return order;
  }

  reject(id: string): PaymentOrder | null {
    const order = this.findById(id);
    if (!order) return null;
    if (order.status === 'rejected') return order;
    if (order.status !== 'pending') {
      throw new Error('Only pending payment orders can be rejected.');
    }
    order.status = 'rejected';
    order.reviewedAt = new Date().toISOString();
    this.saveToDisk();
    return order;
  }
}
