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
import { OsPlatform, PublicAccount, UserStore } from './userStore.ts';

export interface ServerAppOptions {
  store?: UserStore;
  secret?: string;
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

export function createApiRouter(options: ServerAppOptions = {}): Router {
  const router = Router();
  const store = options.store ?? new UserStore();
  const secret = options.secret ?? getAuthSecret();

  router.use(express.json());

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'syncrobyt-auth', timestamp: new Date().toISOString() });
  });

  router.post('/auth/register', (req: Request, res: Response) => {
    const { fullName, email, password, pendingLicense } = req.body ?? {};
    const result = store.register({ fullName, email, password, pendingLicense });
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

  router.post('/license', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Please sign in before purchasing a license.' });
      return;
    }

    const claims = verifyAuthToken(token, secret);
    if (!claims) {
      res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' });
      return;
    }

    const osPlatform = req.body?.osPlatform as OsPlatform;
    if (osPlatform !== 'macos' && osPlatform !== 'windows') {
      res.status(400).json({ ok: false, error: 'Please select macOS or Windows.' });
      return;
    }

    const priceDisplay = typeof req.body?.priceDisplay === 'string' && req.body.priceDisplay.trim()
      ? req.body.priceDisplay.trim()
      : '$3';

    const attached = store.attachLicense(claims.sub, osPlatform, priceDisplay);
    if (!attached.ok || !attached.account || !attached.license) {
      res.status(attached.status).json({ ok: false, error: attached.error });
      return;
    }

    const hashSign = createSignedAuthProof(
      {
        id: attached.account.id,
        email: attached.account.email,
        fullName: attached.account.fullName,
        licenseKey: attached.license.key,
      },
      secret
    );

    res.status(200).json({
      ok: true,
      license: attached.license,
      account: attached.account,
      hashSign,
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
