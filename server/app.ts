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
import { createLicenseKey, normalizeComputerId } from './licenseKeys.ts';
import { PaymentOrder, PaymentOrderStore } from './paymentOrders.ts';
import {
  getManualPaymentConfig,
  normalizeIraqPhone,
  PublicPaymentConfig,
} from './paymentConfig.ts';
import { OsPlatform, PublicAccount, toPublicAccount, UserStore } from './userStore.ts';

export interface ServerAppOptions {
  store?: UserStore;
  orders?: PaymentOrderStore;
  secret?: string;
  adminSecret?: string;
  paymentConfig?: PublicPaymentConfig;
  licenseKeyGenerator?: (computerId: string) => string;
  installerPath?: string;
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

function buildAuthEnvelope(account: PublicAccount, secret: string) {
  const token = signAuthToken(
    { id: account.id, email: account.email, fullName: account.fullName },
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
  const secret = options.secret ?? getAuthSecret();
  const adminSecret = options.adminSecret ?? process.env.ADMIN_SECRET?.trim() ?? '';
  const paymentConfig = options.paymentConfig ?? getManualPaymentConfig();
  const configuredInstallerPath =
    options.installerPath ?? process.env.SYNCROBYT_INSTALLER_PATH?.trim();
  const installerPath =
    configuredInstallerPath ||
    path.resolve(
      process.cwd(),
      '..',
      '..',
      'app',
      'app',
      'Installer',
      'bin',
      'Release',
      'net48',
      'SyncroBytSetup.exe'
    );

  router.use(express.json());

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'syncrobyt-auth', timestamp: new Date().toISOString() });
  });

  router.get('/download/windows', (req: Request, res: Response) => {
    const token = extractToken(req);
    const claims = token ? verifyAuthToken(token, secret) : null;
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Please sign in to download SyncroByt.' });
      return;
    }

    const account = store.findById(claims.sub);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    if (!account.license?.key) {
      res.status(403).json({ ok: false, error: 'An active license is required to download SyncroByt.' });
      return;
    }

    let installerStats: fs.Stats;
    try {
      installerStats = fs.statSync(installerPath);
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        res.status(503).json({ ok: false, error: 'The SyncroByt installer is not available on the server.' });
        return;
      }
      console.error('Could not access the configured SyncroByt installer:', error);
      res.status(500).json({ ok: false, error: 'Could not access the SyncroByt installer.' });
      return;
    }
    if (!installerStats.isFile()) {
      res.status(503).json({ ok: false, error: 'The configured SyncroByt installer is not a file.' });
      return;
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.download(installerPath, 'SyncroBytSetup.exe', (error) => {
      if (!error) return;
      console.error('Could not send the SyncroByt installer:', error);
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Could not send the SyncroByt installer.' });
      }
    });
  });
  router.post('/auth/register', (req: Request, res: Response) => {
    const { fullName, email, password } = req.body ?? {};
    const result = store.register({ fullName, email, password });
    if (!result.ok || !result.account) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
        errors: result.errors,
      });
      return;
    }

    const { token, hashSign } = buildAuthEnvelope(result.account, secret);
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
    const result = store.login({ email, password });
    if (!result.ok || !result.account) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
        errors: result.errors,
      });
      return;
    }

    const { token, hashSign } = buildAuthEnvelope(result.account, secret);
    setSessionCookie(res, token);
    res.status(200).json({
      ok: true,
      account: result.account,
      token,
      hashSign,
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

    const { passwordHash: _ignored, ...account } = stored;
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
      account,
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

  router.post('/auth/logout', (_req: Request, res: Response) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.status(200).json({ ok: true });
  });

  router.get('/payment/config', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, payment: paymentConfig });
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
      res.status(503).json({ ok: false, error: 'Manual payment is not configured yet.' });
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

    const computerIdInput =
      typeof req.body?.computerId === 'string' ? req.body.computerId : '';
    const computerId = normalizeComputerId(computerIdInput);
    if (!computerId) {
      res.status(400).json({ ok: false, error: 'Enter a valid SyncroByt Computer ID.' });
      return;
    }

    const senderPhoneInput =
      typeof req.body?.senderPhone === 'string' ? req.body.senderPhone : '';
    const senderPhone = normalizeIraqPhone(senderPhoneInput);
    if (!senderPhone) {
      res.status(400).json({ ok: false, error: 'Enter a valid Iraqi mobile number used for payment.' });
      return;
    }

    const existing = orders.findPendingForUser(account.id);
    if (existing) {
      if (existing.computerId !== computerId || existing.senderPhone !== senderPhone) {
        res.status(409).json({
          ok: false,
          error: 'You already have a pending payment request. Refresh it or contact support before creating another.',
        });
        return;
      }
      res.status(200).json({ ok: true, order: publicOrder(existing) });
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

  router.post('/admin/accounts/free', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;

    const computerIdInput =
      typeof req.body?.computerId === 'string' ? req.body.computerId : '';
    const computerId = normalizeComputerId(computerIdInput);
    if (!computerId) {
      res.status(400).json({ ok: false, error: 'Enter a valid SyncroByt Computer ID.' });
      return;
    }

    const privateKey = process.env.SYNCROBYT_LICENSE_PRIVATE_KEY_B64?.trim() ?? '';
    if (!options.licenseKeyGenerator && !privateKey) {
      res.status(503).json({ ok: false, error: 'License signing is not configured on the server.' });
      return;
    }

    let licenseKey: string;
    try {
      licenseKey = options.licenseKeyGenerator
        ? options.licenseKeyGenerator(computerId)
        : createLicenseKey(computerId, privateKey);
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
        computerId,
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

  router.post('/admin/orders/:id/approve', (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    const order = orders.findById(req.params.id);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Payment request not found.' });
      return;
    }
    if (order.status === 'approved' && order.licenseKey) {
      res.status(200).json({ ok: true, order });
      return;
    }
    if (order.status !== 'pending') {
      res.status(409).json({ ok: false, error: 'Only pending payment requests can be approved.' });
      return;
    }

    const account = store.findById(order.userId);
    if (!account) {
      res.status(404).json({ ok: false, error: 'The buyer account no longer exists.' });
      return;
    }

    let licenseKey = account.license?.key;
    if (account.license) {
      if (account.license.computerId !== order.computerId || !licenseKey) {
        res.status(409).json({ ok: false, error: 'The buyer already has a different active license.' });
        return;
      }
    } else {
      const privateKey = process.env.SYNCROBYT_LICENSE_PRIVATE_KEY_B64?.trim() ?? '';
      if (!options.licenseKeyGenerator && !privateKey) {
        res.status(503).json({ ok: false, error: 'License signing is not configured on the server.' });
        return;
      }
      try {
        licenseKey = options.licenseKeyGenerator
          ? options.licenseKeyGenerator(order.computerId)
          : createLicenseKey(order.computerId, privateKey);
      } catch (error) {
        console.error('Could not generate an approved SyncroByt license key:', error);
        res.status(500).json({ ok: false, error: 'Could not generate the activation key.' });
        return;
      }
    }

    const attached = store.attachLicenseWithKey(
      account.id,
      order.computerId,
      licenseKey,
      order.priceDisplay
    );
    if (!attached.ok || !attached.license || !attached.account) {
      res.status(attached.status).json({ ok: false, error: attached.error });
      return;
    }

    try {
      const approved = orders.approve(order.id, attached.license.key);
      if (!approved) {
        res.status(404).json({ ok: false, error: 'Payment request not found.' });
        return;
      }
      res.status(200).json({ ok: true, order: approved });
    } catch (error) {
      console.error('License was saved but payment request status could not be updated:', error);
      res.status(500).json({
        ok: false,
        error: 'The license was saved but the payment status update failed. Retry approval to finish.',
      });
    }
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

  router.post('/license', (_req: Request, res: Response) => {
    res.status(410).json({
      ok: false,
      error: 'Instant license issuance is disabled. Payment must be approved by an admin.',
    });
  });

  return router;
}

export function createServerApp(options: ServerAppOptions = {}) {
  const app = express();
  app.use('/api', createApiRouter(options));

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
