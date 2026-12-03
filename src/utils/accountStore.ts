import { OsPlatform } from './lyricsEngine';

export interface SyncroBytLicense {
  key: string;
  osPlatform: OsPlatform;
  purchasedAt: string;
  priceDisplay: string;
}

export interface SyncroBytAccount {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  license: SyncroBytLicense | null;
}

export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type PortalTab = 'signup' | 'login' | 'checkout' | 'account';

export function getVisiblePortalTabs(
  isLoggedIn: boolean
): Array<{ id: PortalTab; label: string }> {
  if (isLoggedIn) {
    return [
      { id: 'account', label: 'My Account' },
      { id: 'checkout', label: 'Checkout' },
    ];
  }
  return [
    { id: 'signup', label: 'Create Account' },
    { id: 'login', label: 'Sign In' },
  ];
}

export function resolvePortalTab(
  requestedTab: PortalTab,
  isLoggedIn: boolean
): PortalTab {
  if (isLoggedIn) {
    return requestedTab === 'checkout' ? 'checkout' : 'account';
  }
  return requestedTab === 'login' ? 'login' : 'signup';
}

const ACCOUNTS_STORAGE_KEY = 'syncrobyt_accounts_v1';
const SESSION_STORAGE_KEY = 'syncrobyt_session_email_v1';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPasswordLocal(password: string): string {
  // Lightweight deterministic obfuscation for local browser account state
  let hash = 5381;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) + hash) ^ password.charCodeAt(i);
  }
  return `sb_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function generateLicenseKey(email: string, os: OsPlatform): string {
  const seed = `${normalizeEmail(email)}:${os}:${Date.now()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(0, 4);
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(0, 4);
  return `SYNC-2026-${partA}-${partB}`;
}

export function validateSignupInput(input: SignupInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  if (!input.fullName || input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your name.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.password || input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateLoginInput(input: LoginInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.password || input.password.length < 1) {
    errors.password = 'Please enter your password.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function registerAccountInList(
  accounts: SyncroBytAccount[],
  input: SignupInput
): {
  ok: boolean;
  error?: string;
  account?: SyncroBytAccount;
  accounts: SyncroBytAccount[];
} {
  const cleanEmail = normalizeEmail(input.email);
  const existing = accounts.find((a) => normalizeEmail(a.email) === cleanEmail);
  if (existing) {
    return {
      ok: false,
      error: 'An account with this email already exists. Try signing in instead.',
      accounts,
    };
  }

  const account: SyncroBytAccount = {
    id: `acc_${Date.now().toString(36)}`,
    fullName: input.fullName.trim(),
    email: cleanEmail,
    passwordHash: hashPasswordLocal(input.password),
    createdAt: new Date().toISOString(),
    license: null,
  };

  return {
    ok: true,
    account,
    accounts: [...accounts, account],
  };
}

export function authenticateAccountInList(
  accounts: SyncroBytAccount[],
  input: LoginInput
): {
  ok: boolean;
  error?: string;
  account?: SyncroBytAccount;
} {
  const cleanEmail = normalizeEmail(input.email);
  const found = accounts.find((a) => normalizeEmail(a.email) === cleanEmail);
  if (!found || found.passwordHash !== hashPasswordLocal(input.password)) {
    return {
      ok: false,
      error: 'Incorrect email or password.',
    };
  }
  return { ok: true, account: found };
}

export function attachLicenseInList(
  accounts: SyncroBytAccount[],
  email: string,
  osPlatform: OsPlatform,
  priceDisplay: string
): {
  license: SyncroBytLicense;
  accounts: SyncroBytAccount[];
  updatedAccount: SyncroBytAccount | null;
} {
  const cleanEmail = normalizeEmail(email);
  const existingAcc = accounts.find((a) => normalizeEmail(a.email) === cleanEmail);
  const license: SyncroBytLicense = existingAcc?.license
    ? { ...existingAcc.license, osPlatform }
    : {
        key: generateLicenseKey(cleanEmail, osPlatform),
        osPlatform,
        purchasedAt: new Date().toISOString(),
        priceDisplay,
      };

  let updatedAccount: SyncroBytAccount | null = null;
  const nextAccounts = accounts.map((acc) => {
    if (normalizeEmail(acc.email) === cleanEmail) {
      updatedAccount = { ...acc, license };
      return updatedAccount;
    }
    return acc;
  });

  return { license, accounts: nextAccounts, updatedAccount };
}

export function loadStoredAccounts(): SyncroBytAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredAccounts(accounts: SyncroBytAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSessionEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSessionEmail(email: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (email) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, normalizeEmail(email));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}
