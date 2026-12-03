import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { generateServerLicenseKey, normalizeEmail } from './userStore.ts';

export interface ActivationCodeRecord {
  id: string;
  code: string;
  note: string;
  createdAt: string;
  redeemedByEmail: string | null;
  redeemedAt: string | null;
}

interface PersistedActivationCodes {
  codes: ActivationCodeRecord[];
}

export function normalizeActivationCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export class ActivationCodeStore {
  private readonly filePath: string | null;
  private codes: ActivationCodeRecord[] = [];

  constructor(filePath?: string | null) {
    this.filePath =
      filePath === null
        ? null
        : filePath ?? path.resolve(process.cwd(), '.data', 'activation-codes.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedActivationCodes>;
      if (Array.isArray(parsed.codes)) {
        this.codes = parsed.codes;
      }
    } catch {
      this.codes = [];
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify({ codes: this.codes } satisfies PersistedActivationCodes, null, 2),
      { encoding: 'utf8', mode: 0o600 }
    );
    fs.renameSync(tmpPath, this.filePath);
  }

  generate(input?: { note?: string; redeemedByEmail?: string | null }): ActivationCodeRecord {
    let code = generateServerLicenseKey();
    while (this.codes.some((entry) => entry.code === code)) {
      code = generateServerLicenseKey();
    }

    const now = new Date().toISOString();
    const redeemedEmail = input?.redeemedByEmail
      ? normalizeEmail(input.redeemedByEmail)
      : null;

    const record: ActivationCodeRecord = {
      id: `code_${crypto.randomUUID()}`,
      code,
      note: (input?.note ?? '').trim(),
      createdAt: now,
      redeemedByEmail: redeemedEmail,
      redeemedAt: redeemedEmail ? now : null,
    };

    this.codes.push(record);
    this.saveToDisk();
    return record;
  }

  list(): ActivationCodeRecord[] {
    return [...this.codes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  redeem(
    rawCode: string,
    email: string
  ): { ok: true; record: ActivationCodeRecord } | { ok: false; status: number; error: string } {
    const cleanCode = normalizeActivationCode(rawCode);
    if (!cleanCode) {
      return { ok: false, status: 400, error: 'Enter an activation code.' };
    }

    const record = this.codes.find((entry) => entry.code === cleanCode);
    if (!record) {
      return { ok: false, status: 404, error: 'Activation code not found.' };
    }
    if (record.redeemedByEmail) {
      return { ok: false, status: 409, error: 'This activation code has already been redeemed.' };
    }

    record.redeemedByEmail = normalizeEmail(email);
    record.redeemedAt = new Date().toISOString();
    this.saveToDisk();
    return { ok: true, record };
  }
}
