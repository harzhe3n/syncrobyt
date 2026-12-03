import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, verifyPassword } from './authCrypto.ts';
import { normalizeIraqPhone } from './paymentConfig.ts';

export type OsPlatform = 'windows';

export interface SyncroBytLicense {
  key: string;
  osPlatform: OsPlatform;
  purchasedAt: string;
  priceDisplay: string;
  computerId?: string | null;
}

export interface ActiveDeviceRecord {
  deviceId: string;
  deviceName: string;
  sessionJti: string;
  signedInAt: string;
}

export interface PublicActiveDevice {
  deviceName: string;
  signedInAt: string;
}

export interface StoredAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  createdAt: string;
  license: SyncroBytLicense | null;
  activeDevice?: ActiveDeviceRecord | null;
}

export type PublicAccount = Omit<StoredAccount, 'passwordHash' | 'activeDevice'> & {
  activeDevice?: PublicActiveDevice | null;
};

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function toPublicAccount(account: StoredAccount): PublicAccount {
  const { passwordHash: _passwordHash, activeDevice, ...rest } = account;
  return {
    ...rest,
    activeDevice: activeDevice
      ? {
          deviceName: activeDevice.deviceName,
          signedInAt: activeDevice.signedInAt,
        }
      : null,
  };
}

export function generateServerLicenseKey(): string {
  const bytes = crypto.randomBytes(4);
  const partA = bytes.subarray(0, 2).toString('hex').toUpperCase();
  const partB = bytes.subarray(2, 4).toString('hex').toUpperCase();
  return `SYNC-2026-${partA}-${partB}`;
}

export class UserStore {
  private readonly filePath: string | null;
  private accounts: StoredAccount[] = [];

  constructor(filePath?: string | null) {
    if (filePath === null) {
      this.filePath = null;
    } else {
      this.filePath =
        filePath ?? path.resolve(process.cwd(), '.data', 'accounts.json');
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.accounts = parsed;
      }
    } catch {
      this.accounts = [];
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.accounts, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  findByEmail(email: string): StoredAccount | undefined {
    const clean = normalizeEmail(email);
    return this.accounts.find((acc) => normalizeEmail(acc.email) === clean);
  }

  findByPhone(phone: string): StoredAccount | undefined {
    const clean = normalizeIraqPhone(phone);
    if (!clean) return undefined;
    return this.accounts.find((acc) => normalizeIraqPhone(acc.phone) === clean);
  }

  findById(id: string): StoredAccount | undefined {
    return this.accounts.find((acc) => acc.id === id);
  }

  findByLicenseKey(key: string): StoredAccount | undefined {
    const clean = key.trim().toUpperCase();
    if (!clean) return undefined;
    return this.accounts.find((acc) => acc.license?.key.trim().toUpperCase() === clean);
  }

  attachPhone(userId: string, phone: string): boolean {
    const clean = normalizeIraqPhone(phone);
    if (!clean) return false;
    const idx = this.accounts.findIndex((acc) => acc.id === userId);
    if (idx === -1) return false;
    this.accounts[idx] = { ...this.accounts[idx], phone: clean };
    this.saveToDisk();
    return true;
  }

  bindDesktopDevice(
    userId: string,
    deviceId: string,
    deviceName: string,
    sessionJti: string
  ): {
    ok: boolean;
    status: number;
    error?: string;
    replacedPreviousDevice?: boolean;
    account?: PublicAccount;
  } {
    const idx = this.accounts.findIndex((acc) => acc.id === userId);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }

    const cleanDeviceId = deviceId.trim();
    if (!cleanDeviceId || cleanDeviceId.length < 6) {
      return { ok: false, status: 400, error: 'Invalid device identifier.' };
    }

    const current = this.accounts[idx];
    const replacedPreviousDevice = Boolean(
      current.activeDevice && current.activeDevice.deviceId !== cleanDeviceId
    );

    const updated: StoredAccount = {
      ...current,
      activeDevice: {
        deviceId: cleanDeviceId,
        deviceName: deviceName.trim().slice(0, 64) || 'Windows PC',
        sessionJti,
        signedInAt: new Date().toISOString(),
      },
    };
    this.accounts[idx] = updated;
    this.saveToDisk();

    return {
      ok: true,
      status: 200,
      replacedPreviousDevice,
      account: toPublicAccount(updated),
    };
  }

  clearDesktopDevice(userId: string, onlyIfDeviceId?: string): PublicAccount | null {
    const idx = this.accounts.findIndex((acc) => acc.id === userId);
    if (idx === -1) return null;

    const current = this.accounts[idx];
    if (
      onlyIfDeviceId &&
      current.activeDevice &&
      current.activeDevice.deviceId !== onlyIfDeviceId
    ) {
      return toPublicAccount(current);
    }

    const updated: StoredAccount = {
      ...current,
      activeDevice: null,
    };
    this.accounts[idx] = updated;
    this.saveToDisk();
    return toPublicAccount(updated);
  }

  register(input: RegisterPayload): {
    ok: boolean;
    status: number;
    error?: string;
    errors?: Record<string, string>;
    account?: PublicAccount;
  } {
    return this.createAccount(input, null, true);
  }

  registerWithLicense(input: RegisterPayload, license: SyncroBytLicense): {
    ok: boolean;
    status: number;
    error?: string;
    errors?: Record<string, string>;
    account?: PublicAccount;
  } {
    return this.createAccount(input, license, false);
  }

  private createAccount(
    input: RegisterPayload,
    license: SyncroBytLicense | null,
    requirePhone: boolean
  ): {
    ok: boolean;
    status: number;
    error?: string;
    errors?: Record<string, string>;
    account?: PublicAccount;
  } {
    const errors: Record<string, string> = {};
    const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
    const rawEmail = typeof input.email === 'string' ? input.email.trim() : '';
    const rawPhone = typeof input.phone === 'string' ? input.phone.trim() : '';
    const cleanPhone = normalizeIraqPhone(rawPhone);
    const password = typeof input.password === 'string' ? input.password : '';

    if (fullName.length < 2) {
      errors.fullName = 'Please enter your name.';
    }
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if ((requirePhone || rawPhone.length > 0) && !cleanPhone) {
      errors.phone = 'Please enter a valid Iraqi mobile number (e.g. 0750 123 4567).';
    }
    if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(errors).length > 0) {
      return {
        ok: false,
        status: 400,
        error: Object.values(errors)[0],
        errors,
      };
    }

    const cleanEmail = normalizeEmail(rawEmail);
    if (this.findByEmail(cleanEmail)) {
      return {
        ok: false,
        status: 409,
        error: 'An account with this email already exists. Try signing in instead.',
      };
    }
    if (cleanPhone && this.findByPhone(cleanPhone)) {
      return {
        ok: false,
        status: 409,
        error: 'An account with this phone number already exists.',
        errors: { phone: 'This phone number is already linked to another account.' },
      };
    }

    const created: StoredAccount = {
      id: `acc_${crypto.randomUUID()}`,
      fullName,
      email: cleanEmail,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
      license,
    };

    this.accounts.push(created);
    this.saveToDisk();

    return {
      ok: true,
      status: 201,
      account: toPublicAccount(created),
    };
  }

  login(input: LoginPayload): {
    ok: boolean;
    status: number;
    error?: string;
    errors?: Record<string, string>;
    account?: PublicAccount;
  } {
    const errors: Record<string, string> = {};
    const rawEmail = typeof input.email === 'string' ? input.email.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (password.length < 1) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      return {
        ok: false,
        status: 400,
        error: Object.values(errors)[0],
        errors,
      };
    }

    const found = this.findByEmail(rawEmail);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect email or password.',
      };
    }

    return {
      ok: true,
      status: 200,
      account: toPublicAccount(found),
    };
  }

  attachLicense(
    userId: string,
    osPlatform: OsPlatform,
    priceDisplay: string
  ): {
    ok: boolean;
    status: number;
    error?: string;
    license?: SyncroBytLicense;
    account?: PublicAccount;
  } {
    const idx = this.accounts.findIndex((acc) => acc.id === userId);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }

    const current = this.accounts[idx];
    const license: SyncroBytLicense = current.license
      ? { ...current.license, osPlatform }
      : {
          key: generateServerLicenseKey(),
          osPlatform,
          purchasedAt: new Date().toISOString(),
          priceDisplay,
        };

    const updated: StoredAccount = { ...current, license };
    this.accounts[idx] = updated;
    this.saveToDisk();

    return {
      ok: true,
      status: 200,
      license,
      account: toPublicAccount(updated),
    };
  }

  attachLicenseWithKey(
    userId: string,
    computerId: string | null | undefined,
    key: string,
    priceDisplay: string
  ): {
    ok: boolean;
    status: number;
    error?: string;
    license?: SyncroBytLicense;
    account?: PublicAccount;
  } {
    const idx = this.accounts.findIndex((account) => account.id === userId);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }

    const current = this.accounts[idx];
    if (current.license) {
      if ((current.license.computerId ?? null) === (computerId ?? null) && current.license.key === key) {
        return {
          ok: true,
          status: 200,
          license: current.license,
          account: toPublicAccount(current),
        };
      }
      return {
        ok: false,
        status: 409,
        error: 'This account already has an active license.',
      };
    }

    const license: SyncroBytLicense = {
      key,
      osPlatform: 'windows',
      purchasedAt: new Date().toISOString(),
      priceDisplay,
      ...(computerId ? { computerId } : {}),
    };
    const updated: StoredAccount = { ...current, license };
    this.accounts[idx] = updated;
    this.saveToDisk();

    return {
      ok: true,
      status: 200,
      license,
      account: toPublicAccount(updated),
    };
  }
}
