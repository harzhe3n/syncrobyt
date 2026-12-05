import crypto from 'node:crypto';
import express, { Request, Response, Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  AuthHashSign,
  createSignedAuthProof,
  getAuthSecret,
  signAuthToken,
  verifyAuthToken,
  verifySignedAuthProof,
} from './authCrypto.ts';
import {
  matchPendingFibOrder,
  ProcessedFibTxStore,
  verifyFibWebhookAuth,
} from './fibPayment.ts';
import { ActivationCodeStore } from './activationCodes.ts';
import { AppUpdateStore } from './appUpdates.ts';
import { KeyLeaseStore, normalizeLicenseKeyInput } from './keyLeases.ts';
import { createLicenseKey, normalizeComputerId } from './licenseKeys.ts';
import {
  getTelegramBotConfig,
  notifyAdminsOfOrder,
  startTelegramBotPolling,
  TelegramBotConfig,
} from './telegramBot.ts';
import { PaymentOrder, PaymentOrderStore } from './paymentOrders.ts';
import {
  getManualPaymentConfig,
  normalizeIraqPhone,
  PublicPaymentConfig,
} from './paymentConfig.ts';
import {
  generateServerLicenseKey,
  OsPlatform,
  PublicAccount,
  toPublicAccount,
  UserStore,
} from './userStore.ts';

export interface ServerAppOptions {
  store?: UserStore;
  orders?: PaymentOrderStore;
  processedFibStore?: ProcessedFibTxStore;
  activationCodes?: ActivationCodeStore;
  appUpdates?: AppUpdateStore;
  keyLeases?: KeyLeaseStore;
  secret?: string;
  adminSecret?: string;
  fibWebhookSecret?: string;
  telegramConfig?: TelegramBotConfig;
  enableTelegramPolling?: boolean;
  paymentConfig?: PublicPaymentConfig;
  licenseKeyGenerator?: (computerId: string) => string;
  serveStatic?: boolean;
  distDir?: string;
}

const SESSION_COOKIE_NAME = 'sb_session';
const TOKEN_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TOKEN_MAX_AGE_MS,
    path: '/',
  });
}

function buildAuthEnvelope(
  account: PublicAccount,
  secret: string,
  deviceId?: string,
  activationKey?: string
) {
  const token = signAuthToken(
    {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      ...(deviceId ? { deviceId } : {}),
      ...(activationKey ? { activationKey } : {}),
    },
    secret
  );
  const hashSign = createSignedAuthProof(
    {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      licenseKey: account.license?.key ?? null,
    },
    secret
  );
  return { token, hashSign };
}

function readDeviceMeta(req: Request): { deviceId: string; deviceName: string } {
  const bodyDeviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
  const headerDeviceId =
    typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'].trim() : '';
  const queryDeviceId =
    typeof req.query?.deviceId === 'string' ? req.query.deviceId.trim() : '';
  const deviceId = bodyDeviceId || headerDeviceId || queryDeviceId;

  const bodyDeviceName =
    typeof req.body?.deviceName === 'string' ? req.body.deviceName.trim() : '';
  const headerDeviceName =
    typeof req.headers['x-device-name'] === 'string'
      ? req.headers['x-device-name'].trim()
      : '';
  const deviceName = bodyDeviceName || headerDeviceName || 'Windows PC';
  return { deviceId, deviceName };
}

function safeEqualSecret(expected: string, actual: string): boolean {
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const actualBuffer = Buffer.from(actual, 'utf8');
  return expectedBuffer.length === actualBuffer.length &&
    expectedBuffer.length > 0 &&
    crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

function publicOrder(order: PaymentOrder): Omit<PaymentOrder, 'userId'> {
  const { userId: _userId, ...result } = order;
  return result;
}

export function createApiRouter(options: ServerAppOptions = {}): Router {
  const router = Router();
  const store = options.store ?? new UserStore();
  const orders = options.orders ?? new PaymentOrderStore();
  const processedFibStore = options.processedFibStore ?? new ProcessedFibTxStore();
  const activationCodes = options.activationCodes ?? new ActivationCodeStore();
  const appUpdates = options.appUpdates ?? new AppUpdateStore();
  const keyLeases = options.keyLeases ?? new KeyLeaseStore();
  const secret = options.secret ?? getAuthSecret();
  const adminSecret = options.adminSecret ?? process.env.ADMIN_SECRET?.trim() ?? '';
  const fibWebhookSecret =
    options.fibWebhookSecret ?? process.env.FIB_WEBHOOK_SECRET?.trim() ?? '';
  const telegramConfig = options.telegramConfig ?? getTelegramBotConfig();
  const paymentConfig = options.paymentConfig ?? getManualPaymentConfig();

  router.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'syncrobyt-auth', timestamp: new Date().toISOString() });
  });

  const handleAppUpdateCheck = (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawCurrent =
      typeof req.query?.version === 'string'
        ? req.query.version
        : typeof req.query?.current === 'string'
          ? req.query.current
          : typeof req.headers['x-app-version'] === 'string'
            ? req.headers['x-app-version']
            : null;
    res.status(200).json({
      ok: true,
      ...appUpdates.checkForClient(rawCurrent),
    });
  };

  router.get('/updates/latest', handleAppUpdateCheck);
  router.get('/app/notifications', handleAppUpdateCheck);

  router.get('/download/windows', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in first to download SyncroByt.',
      });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(401).json({
        ok: false,
        error: 'Account not found. Please sign in again.',
      });
      return;
    }

    if (!account.license) {
      res.status(403).json({
        ok: false,
        error: 'Your subscription is pending admin activation. Complete payment and wait for approval to download.',
      });
      return;
    }

    const installerUrl =
      process.env.WINDOWS_INSTALLER_URL?.trim() ||
      'https://github.com/harzhe3n/syncrobyt/releases/latest/download/SyncroBytSetup.exe';
    res.redirect(302, installerUrl);
  });
  router.post('/auth/register', (req: Request, res: Response) => {
    const { fullName, email, password, phone } = req.body ?? {};
    const { deviceId } = readDeviceMeta(req);
    const result = store.register({ fullName, email, password, phone });
    if (!result.ok || !result.account) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
        errors: result.errors,
      });
      return;
    }

    const { token, hashSign } = buildAuthEnvelope(result.account, secret, deviceId || undefined);
    setSessionCookie(res, token);
    res.status(201).json({
      ok: true,
      account: result.account,
      token,
      hashSign,
    });
  });

  router.post('/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    const { deviceId, deviceName } = readDeviceMeta(req);
    const result = store.login({ email, password });
    if (!result.ok || !result.account) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
        errors: result.errors,
      });
      return;
    }

    let account = result.account;
    let replacedPreviousDevice = false;
    const { token, hashSign } = buildAuthEnvelope(account, secret, deviceId || undefined);

    if (deviceId && account.license) {
      const claims = verifyAuthToken(token, secret);
      const bound = store.bindDesktopDevice(
        account.id,
        deviceId,
        deviceName,
        claims?.jti ?? ''
      );
      if (!bound.ok || !bound.account) {
        res.status(bound.status).json({
          ok: false,
          error: bound.error ?? 'Could not sign in on this device.',
        });
        return;
      }
      account = bound.account;
      replacedPreviousDevice = Boolean(bound.replacedPreviousDevice);
    }

    setSessionCookie(res, token);
    res.status(200).json({
      ok: true,
      account,
      token,
      hashSign,
      replacedPreviousDevice,
    });
  });

  router.get('/auth/me', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }

    const claims = verifyAuthToken(token, secret);
    if (!claims) {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      res.status(401).json({ ok: false, error: 'Invalid or expired session token.' });
      return;
    }

    const stored = store.findById(claims.sub);
    if (!stored) {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      res.status(401).json({ ok: false, error: 'Account no longer exists.' });
      return;
    }

    let activeKey: string | null = null;
    if (claims.activationKey) {
      const { deviceId: callerDeviceId } = readDeviceMeta(req);
      if (callerDeviceId && claims.deviceId && callerDeviceId !== claims.deviceId) {
        res.status(401).json({ ok: false, error: 'Session belongs to another device.' });
        return;
      }
      const lease = keyLeases.findByKey(claims.activationKey);
      if (!lease) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: 'This activation key was signed out. Please re-apply your activation key.',
        });
        return;
      }
      if (lease.deviceId !== claims.deviceId) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: `Signed out because activation key ${claims.activationKey} was activated on another device (${lease.deviceName}).`,
        });
        return;
      }
      if (lease.sessionJti !== claims.jti || lease.userId !== stored.id) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: 'This device session was signed out. Please sign in and apply your activation key again.',
        });
        return;
      }
      activeKey = lease.activationKey;
    } else if (claims.deviceId) {
      const { deviceId: callerDeviceId } = readDeviceMeta(req);
      if (callerDeviceId && callerDeviceId !== claims.deviceId) {
        res.status(401).json({ ok: false, error: 'Session belongs to another device.' });
        return;
      }
      const keyLease = stored.license?.key ? keyLeases.findByKey(stored.license.key) : undefined;
      if (keyLease && keyLease.deviceId !== claims.deviceId) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: `Signed out because activation key ${stored.license!.key} was activated on another device (${keyLease.deviceName}).`,
        });
        return;
      }
      if (!stored.activeDevice) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: 'This device session was signed out. Please sign in again.',
        });
        return;
      }
      if (stored.activeDevice.deviceId !== claims.deviceId) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: `Signed out because this activation key was signed in on another device (${stored.activeDevice.deviceName}).`,
        });
        return;
      }
      if (stored.activeDevice.sessionJti !== claims.jti) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.status(401).json({
          ok: false,
          error: 'This device session was signed out. Please sign in again.',
        });
        return;
      }
      activeKey = stored.license?.key ?? null;
    }

    const baseAccount = toPublicAccount(stored);
    const keyLeaseForOwner = stored.license?.key
      ? keyLeases.findByKey(stored.license.key)
      : undefined;
    const account = keyLeaseForOwner
      ? {
          ...baseAccount,
          activeDevice: {
            deviceName: keyLeaseForOwner.deviceName,
            signedInAt: keyLeaseForOwner.activatedAt,
          },
        }
      : baseAccount;
    const hashSign = createSignedAuthProof(
      {
        id: account.id,
        email: account.email,
        fullName: account.fullName,
        licenseKey: activeKey ?? account.license?.key ?? null,
      },
      secret
    );

    res.status(200).json({
      ok: true,
      account,
      activeKey,
      token,
      hashSign,
    });
  });

  router.post('/auth/verify', (req: Request, res: Response) => {
    const tokenFromBody = typeof req.body?.token === 'string' ? req.body.token : null;
    const token = tokenFromBody ?? extractToken(req);
    if (!token) {
      res.status(400).json({ ok: false, valid: false, error: 'Token is required.' });
      return;
    }

    const claims = verifyAuthToken(token, secret);
    if (!claims) {
      res.status(401).json({ ok: false, valid: false, error: 'Invalid or expired signature.' });
      return;
    }

    const stored = store.findById(claims.sub);
    if (!stored) {
      res.status(404).json({ ok: false, valid: false, error: 'Account not found.' });
      return;
    }

    const proof = req.body?.hashSign as AuthHashSign | undefined;
    const proofValid = proof
      ? verifySignedAuthProof(
          {
            id: stored.id,
            email: stored.email,
            fullName: stored.fullName,
            licenseKey: stored.license?.key ?? null,
          },
          proof,
          secret
        )
      : true;

    if (!proofValid) {
      res.status(401).json({ ok: false, valid: false, error: 'Invalid hash signature.' });
      return;
    }

    res.status(200).json({
      ok: true,
      valid: true,
      claims,
    });
  });

  router.post('/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    const { deviceId } = readDeviceMeta(req);
    const targetDeviceId = claims?.deviceId || deviceId;
    if (targetDeviceId) {
      keyLeases.releaseByDevice(targetDeviceId);
    }
    if (claims && targetDeviceId) {
      store.clearDesktopDevice(claims.sub, targetDeviceId);
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.status(200).json({ ok: true });
  });

  router.post('/auth/device/signout', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const stored = store.findById(claims.sub);
    if (!stored) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    if (stored.license?.key) {
      keyLeases.releaseByKey(stored.license.key);
    }
    keyLeases.releaseByUser(stored.id);
    const updated = store.clearDesktopDevice(claims.sub);
    res.status(200).json({ ok: true, account: updated });
  });

  router.get('/payment/config', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      payment: paymentConfig,
      fibWebhookConfigured: fibWebhookSecret.length >= 16,
      telegramBotConfigured: telegramConfig.configured,
    });
  });

  router.post('/payment/orders', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Please sign in to create a payment request.' });
      return;
    }

    const claims = verifyAuthToken(token, secret);
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' });
      return;
    }

    if (!paymentConfig.configured) {
      res.status(503).json({ ok: false, error: 'FIB payment is not configured yet.' });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    if (account.license) {
      res.status(409).json({ ok: false, error: 'This account already has an active license.' });
      return;
    }

    const rawComputerId =
      typeof req.body?.computerId === 'string' ? req.body.computerId.trim() : '';
    let computerId: string | null = null;
    if (rawComputerId.length > 0) {
      computerId = normalizeComputerId(rawComputerId);
      if (!computerId) {
        res.status(400).json({ ok: false, error: 'Enter a valid SyncroByt Computer ID.' });
        return;
      }
    }

    const accountPhone = normalizeIraqPhone(account.phone);
    const senderPhoneInput =
      typeof req.body?.senderPhone === 'string' ? req.body.senderPhone.trim() : '';

    let senderPhone: string | null = null;
    if (accountPhone) {
      if (senderPhoneInput.length > 0) {
        const parsedSender = normalizeIraqPhone(senderPhoneInput);
        if (!parsedSender) {
          res.status(400).json({ ok: false, error: 'Enter a valid Iraqi mobile number.' });
          return;
        }
        if (parsedSender !== accountPhone) {
          res.status(403).json({
            ok: false,
            error: 'Only the phone number registered on your account can be used to buy a subscription.',
          });
          return;
        }
      }
      senderPhone = accountPhone;
    } else {
      senderPhone = normalizeIraqPhone(senderPhoneInput);
      if (!senderPhone) {
        res.status(400).json({ ok: false, error: 'Enter a valid Iraqi mobile number used for payment.' });
        return;
      }
      const ownerWithPhone = store.findByPhone(senderPhone);
      if (ownerWithPhone && ownerWithPhone.id !== account.id) {
        res.status(409).json({
          ok: false,
          error: 'Only the phone number registered on your account can be used to buy a subscription.',
        });
        return;
      }
      store.attachPhone(account.id, senderPhone);
    }

    const existing = orders.findPendingForUser(account.id);
    if (existing) {
      const updated =
        existing.senderPhone !== senderPhone
          ? orders.updatePendingSenderPhone(existing.id, senderPhone) ?? existing
          : existing;
      res.status(200).json({ ok: true, order: publicOrder(updated) });
      return;
    }

    const order = orders.create({
      userId: account.id,
      fullName: account.fullName,
      email: account.email,
      computerId,
      senderPhone,
      priceDisplay: paymentConfig.priceDisplay,
    });
    void notifyAdminsOfOrder(order, telegramConfig);
    res.status(201).json({ ok: true, order: publicOrder(order) });
  });

  router.get('/payment/orders/mine', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Please sign in to check your payment request.' });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }

    const order = orders.latestForUser(account.id);
    const hashSign = createSignedAuthProof(
      {
        id: account.id,
        email: account.email,
        fullName: account.fullName,
        licenseKey: account.license?.key ?? null,
      },
      secret
    );
    res.status(200).json({
      ok: true,
      order: order ? publicOrder(order) : null,
      account: toPublicAccount(account),
      hashSign,
    });
  });

  const authorizeAdmin = (req: Request, res: Response): boolean => {
    if (adminSecret.length < 32) {
      res.status(503).json({ ok: false, error: 'Admin access is not configured on the server.' });
      return false;
    }
    const authorization = req.headers.authorization ?? '';
    const supplied = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!safeEqualSecret(adminSecret, supplied)) {
      res.status(401).json({ ok: false, error: 'Admin authentication failed.' });
      return false;
    }
    return true;
  };

  const mintLicenseKey = (computerId?: string | null): string => {
    if (computerId) {
      if (options.licenseKeyGenerator) {
        return options.licenseKeyGenerator(computerId);
      }
      const privateKey = process.env.SYNCROBYT_LICENSE_PRIVATE_KEY_B64?.trim() ?? '';
      if (privateKey) {
        return createLicenseKey(computerId, privateKey);
      }
    }
    return generateServerLicenseKey();
  };

  router.post('/admin/accounts/free', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;

    const rawComputerId =
      typeof req.body?.computerId === 'string' ? req.body.computerId.trim() : '';
    let computerId: string | null = null;
    if (rawComputerId.length > 0) {
      computerId = normalizeComputerId(rawComputerId);
      if (!computerId) {
        res.status(400).json({ ok: false, error: 'Enter a valid SyncroByt Computer ID.' });
        return;
      }
    }

    let licenseKey: string;
    try {
      licenseKey = mintLicenseKey(computerId);
    } catch (error) {
      console.error('Could not generate an admin-granted SyncroByt license key:', error);
      res.status(500).json({ ok: false, error: 'Could not generate the activation key.' });
      return;
    }

    const created = store.registerWithLicense(
      {
        fullName: typeof req.body?.fullName === 'string' ? req.body.fullName : '',
        email: typeof req.body?.email === 'string' ? req.body.email : '',
        password: typeof req.body?.password === 'string' ? req.body.password : '',
      },
      {
        key: licenseKey,
        osPlatform: 'windows',
        purchasedAt: new Date().toISOString(),
        priceDisplay: 'Free (admin grant)',
        ...(computerId ? { computerId } : {}),
      }
    );
    if (!created.ok || !created.account) {
      res.status(created.status).json({
        ok: false,
        error: created.error,
        errors: created.errors,
      });
      return;
    }

    res.status(201).json({ ok: true, account: created.account });
  });

  router.get('/admin/orders', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    res.status(200).json({ ok: true, orders: orders.list() });
  });

  const approvePendingOrder = (
    order: PaymentOrder
  ): { ok: true; order: PaymentOrder } | { ok: false; status: number; error: string } => {
    if (order.status === 'approved' && order.licenseKey) {
      return { ok: true, order };
    }
    if (order.status !== 'pending') {
      return { ok: false, status: 409, error: 'Only pending payment requests can be approved.' };
    }

    const account = store.findById(order.userId);
    if (!account) {
      return { ok: false, status: 404, error: 'The buyer account no longer exists.' };
    }

    let licenseKey = account.license?.key;
    if (account.license) {
      if ((account.license.computerId ?? null) !== (order.computerId ?? null) || !licenseKey) {
        return { ok: false, status: 409, error: 'The buyer already has a different active license.' };
      }
    } else {
      try {
        licenseKey = mintLicenseKey(order.computerId);
      } catch (error) {
        console.error('Could not generate a SyncroByt license key:', error);
        return { ok: false, status: 500, error: 'Could not generate the activation key.' };
      }
    }

    const attached = store.attachLicenseWithKey(
      account.id,
      order.computerId,
      licenseKey,
      order.priceDisplay
    );
    if (!attached.ok || !attached.license || !attached.account) {
      return {
        ok: false,
        status: attached.status,
        error: attached.error ?? 'Could not attach license to account.',
      };
    }

    try {
      const approved = orders.approve(order.id, attached.license.key);
      if (!approved) {
        return { ok: false, status: 404, error: 'Payment request not found.' };
      }
      return { ok: true, order: approved };
    } catch (error) {
      console.error('License was saved but payment request status could not be updated:', error);
      return {
        ok: false,
        status: 500,
        error: 'The license was saved but the payment status update failed. Retry approval to finish.',
      };
    }
  };

  const handleFibWebhook = (req: Request, res: Response) => {
    if (fibWebhookSecret.length < 16) {
      res.status(503).json({ ok: false, error: 'FIB webhook secret is not configured on the server.' });
      return;
    }

    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ??
      JSON.stringify(req.body ?? {});

    const authorized = verifyFibWebhookAuth(
      rawBody,
      {
        signature: typeof req.headers['x-fib-signature'] === 'string'
          ? req.headers['x-fib-signature']
          : undefined,
        secretHeader: typeof req.headers['x-fib-webhook-secret'] === 'string'
          ? req.headers['x-fib-webhook-secret']
          : undefined,
        authorization: req.headers.authorization,
      },
      fibWebhookSecret
    );
    if (!authorized) {
      res.status(401).json({ ok: false, error: 'FIB webhook authentication failed.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const message = [body.message, body.text, body.body, body.msg, body.content]
      .find((v): v is string => typeof v === 'string' && v.trim().length > 0) ?? '';
    const sender = [body.sender, body.from, body.phone, body.address]
      .find((v): v is string => typeof v === 'string' && v.trim().length > 0);
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId : undefined;
    const receivedAt = typeof body.receivedAt === 'string' ? body.receivedAt : undefined;

    if (!message) {
      res.status(400).json({ ok: false, error: 'Notification message text is required.' });
      return;
    }

    const match = matchPendingFibOrder(
      { message, sender, transactionId, receivedAt },
      orders,
      paymentConfig,
      processedFibStore
    );

    if (!match.matched || !match.order) {
      res.status(200).json({
        ok: true,
        matched: false,
        reason: match.reason,
      });
      return;
    }

    const approved = approvePendingOrder(match.order);
    if (!approved.ok) {
      res.status(approved.status).json({ ok: false, error: approved.error });
      return;
    }

    processedFibStore.markProcessed(match.txHash);
    res.status(200).json({
      ok: true,
      matched: true,
      orderId: approved.order.id,
      referenceCode: approved.order.referenceCode,
      licenseKey: approved.order.licenseKey,
    });
  };

  router.post('/payment/fib/webhook', handleFibWebhook);
  router.post('/payments/fib/webhook', handleFibWebhook);

  router.post('/admin/orders/:id/approve', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    const order = orders.findById(req.params.id);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Payment request not found.' });
      return;
    }
    const result = approvePendingOrder(order);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.status(200).json({ ok: true, order: result.order });
  });

  router.post('/admin/orders/:id/reject', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const rejected = orders.reject(req.params.id);
      if (!rejected) {
        res.status(404).json({ ok: false, error: 'Payment request not found.' });
        return;
      }
      res.status(200).json({ ok: true, order: rejected });
    } catch (error) {
      res.status(409).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Payment request cannot be rejected.',
      });
    }
  });

  router.get('/admin/updates', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      latest: appUpdates.getLatest(),
      history: appUpdates.listHistory(),
    });
  });

  router.post('/admin/updates', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    const rawSize = req.body?.size;
    const parsedSize =
      typeof rawSize === 'number'
        ? rawSize
        : typeof rawSize === 'string' && rawSize.trim() !== ''
          ? Number(rawSize)
          : 0;
    const published = appUpdates.publish({
      version: typeof req.body?.version === 'string' ? req.body.version : '',
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      notes: typeof req.body?.notes === 'string' ? req.body.notes : '',
      url: typeof req.body?.url === 'string' ? req.body.url : undefined,
      sha256: typeof req.body?.sha256 === 'string' ? req.body.sha256 : undefined,
      size: Number.isFinite(parsedSize) ? parsedSize : 0,
      channel: typeof req.body?.channel === 'string' ? req.body.channel : 'stable',
      minVersion: typeof req.body?.minVersion === 'string' ? req.body.minVersion : null,
      notify: req.body?.notify !== false,
    });
    if (!published.ok) {
      res.status(published.status).json({ ok: false, error: published.error });
      return;
    }
    res.status(201).json({
      ok: true,
      release: published.release,
      latest: appUpdates.getLatest(),
      history: appUpdates.listHistory(),
    });
  });

  router.delete('/admin/updates/:id', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    const removed = appUpdates.deleteById(req.params.id);
    if (!removed.ok) {
      res.status(removed.status).json({ ok: false, error: removed.error });
      return;
    }
    res.status(200).json({
      ok: true,
      latest: appUpdates.getLatest(),
      history: appUpdates.listHistory(),
    });
  });

  router.get('/admin/codes', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    res.status(200).json({ ok: true, codes: activationCodes.list() });
  });

  router.post('/admin/codes', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const emailInput = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

    if (emailInput) {
      const targetAccount = store.findByEmail(emailInput);
      if (!targetAccount) {
        res.status(404).json({ ok: false, error: 'No registered account found with that email.' });
        return;
      }
      if (targetAccount.license) {
        res.status(409).json({ ok: false, error: 'That account already has an active license.' });
        return;
      }

      const generated = activationCodes.generate({
        note: note || 'Admin direct activation',
        redeemedByEmail: targetAccount.email,
      });
      const attached = store.attachLicenseWithKey(
        targetAccount.id,
        null,
        generated.code,
        'Admin Activation Code'
      );
      if (!attached.ok || !attached.account) {
        res.status(attached.status).json({ ok: false, error: attached.error });
        return;
      }
      res.status(201).json({
        ok: true,
        code: generated,
        activatedAccount: true,
        account: attached.account,
      });
      return;
    }

    const generated = activationCodes.generate({ note });
    res.status(201).json({
      ok: true,
      code: generated,
      activatedAccount: false,
    });
  });

  router.post('/license/redeem', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Please sign in to redeem an activation code.' });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    if (account.license) {
      res.status(409).json({ ok: false, error: 'This account already has an active license.' });
      return;
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const redeemed = activationCodes.redeem(rawCode, account.email);
    if (!redeemed.ok) {
      res.status(redeemed.status).json({ ok: false, error: redeemed.error });
      return;
    }

    const attached = store.attachLicenseWithKey(
      account.id,
      null,
      redeemed.record.code,
      'Activation Code'
    );
    if (!attached.ok || !attached.license || !attached.account) {
      res.status(attached.status).json({ ok: false, error: attached.error });
      return;
    }

    let finalAccount = attached.account;
    const { deviceId: reqDeviceId, deviceName } = readDeviceMeta(req);
    const desktopDeviceId = claims.deviceId || reqDeviceId;
    if (desktopDeviceId) {
      const bound = store.bindDesktopDevice(
        account.id,
        desktopDeviceId,
        deviceName,
        claims.jti
      );
      if (!bound.ok || !bound.account) {
        res.status(bound.status).json({
          ok: false,
          error: bound.error ?? 'This account is already signed in on another device.',
        });
        return;
      }
      finalAccount = bound.account;
    }

    const hashSign = createSignedAuthProof(
      {
        id: finalAccount.id,
        email: finalAccount.email,
        fullName: finalAccount.fullName,
        licenseKey: attached.license.key,
      },
      secret
    );

    res.status(200).json({
      ok: true,
      license: attached.license,
      account: finalAccount,
      hashSign,
    });
  });

  router.post('/license/activate', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Please sign in before applying an activation key.' });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }

    const { deviceId: reqDeviceId, deviceName } = readDeviceMeta(req);
    const deviceId = reqDeviceId || claims.deviceId || '';
    if (!deviceId || deviceId.length < 6) {
      res.status(400).json({ ok: false, error: 'A valid device ID is required to activate SyncroByt.' });
      return;
    }

    const rawKey =
      typeof req.body?.activationKey === 'string'
        ? req.body.activationKey
        : typeof req.body?.key === 'string'
          ? req.body.key
          : typeof req.body?.code === 'string'
            ? req.body.code
            : '';
    const cleanKey = normalizeLicenseKeyInput(rawKey);
    if (!cleanKey) {
      res.status(400).json({ ok: false, error: 'Enter your SyncroByt activation key.' });
      return;
    }

    let resolvedKey: string | null = null;
    const ownerAccount = store.findByLicenseKey(cleanKey);
    if (ownerAccount?.license) {
      resolvedKey = ownerAccount.license.key;
    } else {
      const redeemed = activationCodes.redeem(cleanKey, account.email);
      if (!redeemed.ok) {
        res.status(redeemed.status === 404 ? 404 : redeemed.status).json({
          ok: false,
          error:
            redeemed.status === 404
              ? 'Invalid activation key. Check your key in My Account on syncrobyt.com.'
              : redeemed.error,
        });
        return;
      }
      resolvedKey = redeemed.record.code;
      if (!account.license) {
        store.attachLicenseWithKey(account.id, null, resolvedKey, 'Activation Code');
      }
    }

    const refreshed = store.findById(account.id)!;
    const { token: activeToken, hashSign } = buildAuthEnvelope(
      toPublicAccount(refreshed),
      secret,
      deviceId,
      resolvedKey
    );
    const activeClaims = verifyAuthToken(activeToken, secret);
    if (!activeClaims) {
      res.status(500).json({ ok: false, error: 'Could not issue device activation session.' });
      return;
    }

    const { lease, kickedPrevious } = keyLeases.claimKey({
      activationKey: resolvedKey,
      deviceId,
      deviceName,
      userId: refreshed.id,
      email: refreshed.email,
      sessionJti: activeClaims.jti,
    });

    if (kickedPrevious && kickedPrevious.userId !== refreshed.id) {
      store.clearDesktopDevice(kickedPrevious.userId, kickedPrevious.deviceId);
    }
    const bound = store.bindDesktopDevice(refreshed.id, deviceId, deviceName, activeClaims.jti);
    const finalAccount = bound.account ?? toPublicAccount(refreshed);

    setSessionCookie(res, activeToken);
    res.status(200).json({
      ok: true,
      activationKey: resolvedKey,
      token: activeToken,
      hashSign,
      account: finalAccount,
      activeDevice: {
        deviceName: lease.deviceName,
        signedInAt: lease.activatedAt,
      },
      kickedPreviousDevice: Boolean(kickedPrevious),
      previousDeviceName: kickedPrevious?.deviceName ?? null,
    });
  });

  router.post('/license', (_req: Request, res: Response) => {
    res.status(410).json({
      ok: false,
      error: 'Instant license issuance is disabled. Payment must be approved by an admin.',
    });
  });

  if (options.enableTelegramPolling && telegramConfig.configured) {
    startTelegramBotPolling({
      config: telegramConfig,
      orders,
      activationCodes,
      approveOrder: approvePendingOrder,
      activateEmailDirect: (email, note) => {
        const targetAccount = store.findByEmail(email);
        if (!targetAccount) return { ok: false, error: 'Account not found.' };
        if (targetAccount.license) return { ok: false, error: 'Account already has an active license.' };
        const generated = activationCodes.generate({ note, redeemedByEmail: targetAccount.email });
        const attached = store.attachLicenseWithKey(targetAccount.id, null, generated.code, 'Telegram Activation');
        if (!attached.ok) return { ok: false, error: attached.error ?? 'Could not activate account.' };
        return {
          ok: true,
          code: generated.code,
          ...(targetAccount.phone ? { phone: `0${targetAccount.phone}` } : {}),
        };
      },
      publishAppUpdate: (input) => {
        const res = appUpdates.publish(input);
        if (!res.ok) return { ok: false, error: res.error };
        return { ok: true, version: res.release.version, title: res.release.title };
      },
    });
  }

  return router;
}

export function createServerApp(options: ServerAppOptions = {}) {
  const app = express();
  const sharedUpdates = options.appUpdates ?? new AppUpdateStore();

  // Dynamic manifest endpoint polled by the SyncroByt desktop app for live update notifications
  app.get('/updates/latest.json', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(sharedUpdates.toManifestJson());
  });

  app.use('/api', createApiRouter({ ...options, appUpdates: sharedUpdates }));

  if (options.serveStatic !== false) {
    const distDir = options.distDir ?? path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response, next) => {
        if (req.path.startsWith('/api')) return next();
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}
