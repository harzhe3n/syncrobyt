import { OsPlatform } from './lyricsEngine';

export interface SyncroBytLicense {
  key: string;
  osPlatform: OsPlatform;
  purchasedAt: string;
  priceDisplay: string;
  computerId?: string | null;
}

export interface ActiveDeviceInfo {
  deviceName: string;
  signedInAt: string;
}

export interface SyncroBytAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  createdAt: string;
  license: SyncroBytLicense | null;
  activeDevice?: ActiveDeviceInfo | null;
}

export interface AuthHashSign {
  algorithm: 'HMAC-SHA256';
  payloadHash: string;
  issuedAt: string;
  signature: string;
}

export interface AuthApiResult {
  ok: boolean;
  error?: string;
  errors?: Record<string, string>;
  account?: SyncroBytAccount;
  token?: string;
  hashSign?: AuthHashSign;
}

export type PaymentOrderStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentOrder {
  id: string;
  referenceCode: string;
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

export interface PublicPaymentConfig {
  provider: string;
  receiverPhone: string;
  amountUsd: number;
  amountIqd: number;
  priceDisplay: string;
  configured: boolean;
}

export interface PaymentOrderApiResult {
  ok: boolean;
  error?: string;
  order?: PaymentOrder | null;
  account?: SyncroBytAccount;
  payment?: PublicPaymentConfig;
  hashSign?: AuthHashSign;
}

export interface AdminOrdersApiResult {
  ok: boolean;
  error?: string;
  orders?: Array<PaymentOrder & { userId: string }>;
}

export interface AdminFreeAccountApiResult {
  ok: boolean;
  error?: string;
  errors?: Record<string, string>;
  account?: SyncroBytAccount;
}

export interface ActivationCodeRecord {
  id: string;
  code: string;
  note: string;
  createdAt: string;
  redeemedByEmail: string | null;
  redeemedAt: string | null;
}

export interface AdminCodesApiResult {
  ok: boolean;
  error?: string;
  codes?: ActivationCodeRecord[];
  code?: ActivationCodeRecord;
  activatedAccount?: boolean;
}

export interface AppUpdateRecord {
  id: string;
  version: string;
  title: string;
  notes: string;
  url: string;
  sha256: string;
  size: number;
  channel: string;
  minVersion: string | null;
  published: string;
  notify: boolean;
}

export interface AdminUpdatesApiResult {
  ok: boolean;
  error?: string;
  latest?: AppUpdateRecord;
  release?: AppUpdateRecord;
  history?: AppUpdateRecord[];
}

export interface RedeemCodeApiResult {
  ok: boolean;
  error?: string;
  license?: SyncroBytLicense;
  account?: SyncroBytAccount;
  hashSign?: AuthHashSign;
}

export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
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

const SESSION_STORAGE_KEY = 'syncrobyt_session_email_v1';
const AUTH_TOKEN_STORAGE_KEY = 'syncrobyt_auth_token_v1';
const AUTH_HASH_SIGN_STORAGE_KEY = 'syncrobyt_auth_hash_sign_v1';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeIraqPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw
    .replace(/[\u0660-\u0669]/g, (char) => String(char.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (char) => String(char.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');

  let local = digits;
  if (local.startsWith('00964')) local = local.slice(5);
  else if (local.startsWith('964')) local = local.slice(3);
  else if (local.startsWith('0')) local = local.slice(1);

  return local.length === 10 && local.startsWith('7') ? local : null;
}

export function formatIraqPhoneLocal(raw: string | null | undefined): string {
  const normalized = normalizeIraqPhone(raw);
  return normalized ? `0${normalized}` : (raw?.trim() ?? '');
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
  if (!normalizeIraqPhone(input.phone)) {
    errors.phone = 'Please enter a valid Iraqi mobile number (e.g. 0750 123 4567).';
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

export function loadAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadAuthHashSign(): AuthHashSign | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_HASH_SIGN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthHashSign;
  } catch {
    return null;
  }
}

export function saveAuthHashSign(hashSign: AuthHashSign | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (hashSign) {
      window.localStorage.setItem(AUTH_HASH_SIGN_STORAGE_KEY, JSON.stringify(hashSign));
    } else {
      window.localStorage.removeItem(AUTH_HASH_SIGN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function registerWithApi(
  input: SignupInput
): Promise<AuthApiResult> {
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<AuthApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return {
        ok: false,
        error: data?.error ?? 'Could not create account.',
        errors: data?.errors,
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach authentication server.',
    };
  }
}

export async function loginWithApi(input: LoginInput): Promise<AuthApiResult> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<AuthApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return {
        ok: false,
        error: data?.error ?? 'Incorrect email or password.',
        errors: data?.errors,
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach authentication server.',
    };
  }
}

export async function fetchCurrentSession(token?: string | null): Promise<AuthApiResult> {
  try {
    const activeToken = token ?? loadAuthToken();
    const headers: Record<string, string> = {};
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    const res = await fetch('/api/auth/me', {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    const data = await parseJsonSafe<AuthApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return { ok: false, error: data?.error ?? 'Not authenticated.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to verify session.' };
  }
}

export async function logoutWithApi(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Clear client state regardless of network status
  }
}

export async function fetchPaymentConfig(): Promise<PaymentOrderApiResult> {
  try {
    const res = await fetch('/api/payment/config');
    const data = await parseJsonSafe<PaymentOrderApiResult>(res);
    if (!res.ok || !data?.ok || !data.payment) {
      return { ok: false, error: data?.error ?? 'Could not load payment instructions.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the payment server.' };
  }
}

export async function createPaymentOrderWithApi(
  input: { senderPhone: string; computerId?: string | null },
  token?: string | null
): Promise<PaymentOrderApiResult> {
  try {
    const activeToken = token ?? loadAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    const res = await fetch('/api/payment/orders', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<PaymentOrderApiResult>(res);
    if (!res.ok || !data?.ok || !data.order) {
      return {
        ok: false,
        error: data?.error ?? 'Could not create payment request.',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the payment server.',
    };
  }
}

export async function fetchMyPaymentOrder(
  token?: string | null
): Promise<PaymentOrderApiResult> {
  try {
    const activeToken = token ?? loadAuthToken();
    const headers: Record<string, string> = {};
    if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
    const res = await fetch('/api/payment/orders/mine', {
      headers,
      credentials: 'include',
    });
    const data = await parseJsonSafe<PaymentOrderApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not check payment status.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the payment server.' };
  }
}

export async function fetchAdminOrders(adminSecret: string): Promise<AdminOrdersApiResult> {
  try {
    const res = await fetch('/api/admin/orders', {
      headers: { Authorization: `Bearer ${adminSecret}` },
      cache: 'no-store',
    });
    const data = await parseJsonSafe<AdminOrdersApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not load payment requests.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export async function createFreeAccountWithApi(
  input: Omit<SignupInput, 'phone'> & { phone?: string; computerId?: string | null },
  adminSecret: string
): Promise<AdminFreeAccountApiResult> {
  try {
    const res = await fetch('/api/admin/accounts/free', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<AdminFreeAccountApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return {
        ok: false,
        error: data?.error ?? 'Could not create the free customer account.',
        errors: data?.errors,
      };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

async function updateAdminOrder(
  orderId: string,
  action: 'approve' | 'reject',
  adminSecret: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/${action}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSecret}` },
    });
    const data = await parseJsonSafe<{ ok: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? `Could not ${action} payment request.` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export function approvePaymentOrder(
  orderId: string,
  adminSecret: string
): Promise<{ ok: boolean; error?: string }> {
  return updateAdminOrder(orderId, 'approve', adminSecret);
}

export function rejectPaymentOrder(
  orderId: string,
  adminSecret: string
): Promise<{ ok: boolean; error?: string }> {
  return updateAdminOrder(orderId, 'reject', adminSecret);
}

export async function fetchAdminCodes(adminSecret: string): Promise<AdminCodesApiResult> {
  try {
    const res = await fetch('/api/admin/codes', {
      headers: { Authorization: `Bearer ${adminSecret}` },
      cache: 'no-store',
    });
    const data = await parseJsonSafe<AdminCodesApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not load activation codes.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export async function generateAdminCode(
  input: { email?: string; note?: string },
  adminSecret: string
): Promise<AdminCodesApiResult> {
  try {
    const res = await fetch('/api/admin/codes', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<AdminCodesApiResult>(res);
    if (!res.ok || !data?.ok || !data.code) {
      return { ok: false, error: data?.error ?? 'Could not generate activation code.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export async function redeemActivationCodeWithApi(
  code: string,
  token?: string | null
): Promise<RedeemCodeApiResult> {
  try {
    const activeToken = token ?? loadAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    const res = await fetch('/api/license/redeem', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ code }),
    });
    const data = await parseJsonSafe<RedeemCodeApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return { ok: false, error: data?.error ?? 'Could not redeem activation code.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the activation server.' };
  }
}

export async function disconnectDeviceWithApi(
  token?: string | null
): Promise<AuthApiResult> {
  try {
    const activeToken = token ?? loadAuthToken();
    const headers: Record<string, string> = {};
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    const res = await fetch('/api/auth/device/signout', {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    const data = await parseJsonSafe<AuthApiResult>(res);
    if (!res.ok || !data?.ok || !data.account) {
      return { ok: false, error: data?.error ?? 'Could not sign out active device.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach authentication server.' };
  }
}

export async function fetchAdminUpdates(adminSecret: string): Promise<AdminUpdatesApiResult> {
  try {
    const res = await fetch('/api/admin/updates', {
      headers: { Authorization: `Bearer ${adminSecret}` },
      cache: 'no-store',
    });
    const data = await parseJsonSafe<AdminUpdatesApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not load app update notifications.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export async function publishAdminUpdate(
  input: {
    version: string;
    title?: string;
    notes: string;
    url?: string;
    sha256?: string;
    size?: number;
    minVersion?: string;
    notify?: boolean;
  },
  adminSecret: string
): Promise<AdminUpdatesApiResult> {
  try {
    const res = await fetch('/api/admin/updates', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<AdminUpdatesApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not publish update notification.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}

export async function deleteAdminUpdate(
  id: string,
  adminSecret: string
): Promise<AdminUpdatesApiResult> {
  try {
    const res = await fetch(`/api/admin/updates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminSecret}` },
    });
    const data = await parseJsonSafe<AdminUpdatesApiResult>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? 'Could not delete update notification.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Unable to reach the admin server.' };
  }
}
