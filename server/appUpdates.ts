import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AppUpdateRelease {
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

export interface PublishUpdateInput {
  version: string;
  title?: string;
  notes: string;
  url?: string;
  sha256?: string;
  size?: number;
  channel?: string;
  minVersion?: string | null;
  notify?: boolean;
}

interface PersistedAppUpdates {
  latest: AppUpdateRelease;
  history: AppUpdateRelease[];
}

const DEFAULT_DOWNLOAD_URL =
  'https://github.com/harzhe3n/syncrobyt/releases/latest/download/SyncroBytSetup.exe';

export function parseVersionTuple(raw: string | null | undefined): [number, number, number, number] | null {
  if (!raw) return null;
  const clean = raw.trim().replace(/^[vV]+/, '').split(/[-+]/)[0] ?? '';
  if (!clean) return null;
  const parts = clean.split('.');
  if (parts.length < 2 || parts.length > 4) return null;
  const nums: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < parts.length; i++) {
    if (!/^\d+$/.test(parts[i])) return null;
    nums[i] = Number.parseInt(parts[i], 10);
  }
  return nums;
}

export function compareVersionStrings(a: string, b: string): number {
  const va = parseVersionTuple(a);
  const vb = parseVersionTuple(b);
  if (!va || !vb) return 0;
  for (let i = 0; i < 4; i++) {
    if (va[i] > vb[i]) return 1;
    if (va[i] < vb[i]) return -1;
  }
  return 0;
}

export function isAllowedUpdateUrl(url: string): boolean {
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://')) return true;
  if (lower.startsWith('http://localhost') || lower.startsWith('http://127.0.0.1')) return true;
  return false;
}

function defaultSeedRelease(): AppUpdateRelease {
  const seedPaths = [
    path.resolve(process.cwd(), 'public', 'updates', 'latest.json'),
    path.resolve(process.cwd(), 'dist', 'updates', 'latest.json'),
  ];
  for (const p of seedPaths) {
    if (fs.existsSync(p)) {
      try {
        const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as Partial<AppUpdateRelease>;
        if (raw.version && parseVersionTuple(raw.version)) {
          const cleanVersion = raw.version.trim().replace(/^[vV]+/, '');
          return {
            id: `upd_seed_${cleanVersion}`,
            version: cleanVersion,
            title: (raw.title ?? `SyncroByt v${raw.version}`).trim(),
            notes: (raw.notes ?? 'Bug fixes and improvements.').trim(),
            url: raw.url && isAllowedUpdateUrl(raw.url) ? raw.url.trim() : DEFAULT_DOWNLOAD_URL,
            sha256: (raw.sha256 ?? '').trim(),
            size: typeof raw.size === 'number' && Number.isFinite(raw.size) && raw.size >= 0 ? Math.floor(raw.size) : 0,
            channel: (raw.channel ?? 'stable').trim() || 'stable',
            minVersion: raw.minVersion ? raw.minVersion.trim() : null,
            published: raw.published ?? new Date().toISOString(),
            notify: raw.notify !== false,
          };
        }
      } catch {
        // Fallback below
      }
    }
  }
  return {
    id: 'upd_seed',
    version: '2.0.1',
    title: 'SyncroByt v2.0.1',
    notes: 'Account sign-in & activation with native Windows GPU rendering.',
    url: DEFAULT_DOWNLOAD_URL,
    sha256: '',
    size: 0,
    channel: 'stable',
    minVersion: null,
    published: '2026-12-03T20:30:00Z',
    notify: true,
  };
}

export class AppUpdateStore {
  private readonly filePath: string | null;
  private latest: AppUpdateRelease;
  private history: AppUpdateRelease[];

  constructor(filePath?: string | null, seed?: AppUpdateRelease) {
    this.filePath =
      filePath === null
        ? null
        : filePath ?? path.resolve(process.cwd(), '.data', 'app-updates.json');
    const fallback = seed ?? defaultSeedRelease();
    this.latest = fallback;
    this.history = [fallback];
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedAppUpdates>;
      if (parsed.latest && parseVersionTuple(parsed.latest.version)) {
        this.latest = parsed.latest;
      }
      if (Array.isArray(parsed.history) && parsed.history.length > 0) {
        this.history = parsed.history;
      }
    } catch {
      // Keep seed state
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
        {
          latest: this.latest,
          history: this.history.slice(0, 30),
        } satisfies PersistedAppUpdates,
        null,
        2
      ),
      { encoding: 'utf8', mode: 0o600 }
    );
    fs.renameSync(tmpPath, this.filePath);
  }

  getLatest(): AppUpdateRelease {
    return { ...this.latest };
  }

  listHistory(): AppUpdateRelease[] {
    return this.history.map((item) => ({ ...item }));
  }

  publish(
    input: PublishUpdateInput
  ): { ok: true; release: AppUpdateRelease } | { ok: false; status: number; error: string } {
    const cleanVersion = (input.version ?? '').trim().replace(/^[vV]+/, '');
    if (!parseVersionTuple(cleanVersion)) {
      return {
        ok: false,
        status: 400,
        error: 'Enter a valid version number (e.g. 2.1.0).',
      };
    }

    const notes = (input.notes ?? '').trim();
    if (!notes) {
      return {
        ok: false,
        status: 400,
        error: 'Enter release notes or notification message for app users.',
      };
    }

    const url = (input.url ?? '').trim() || DEFAULT_DOWNLOAD_URL;
    if (!isAllowedUpdateUrl(url)) {
      return {
        ok: false,
        status: 400,
        error: 'Download URL must use HTTPS.',
      };
    }

    const minVersionRaw = input.minVersion?.trim().replace(/^[vV]+/, '') ?? '';
    if (minVersionRaw && !parseVersionTuple(minVersionRaw)) {
      return {
        ok: false,
        status: 400,
        error: 'Minimum version must be a valid version number (e.g. 2.0.0).',
      };
    }

    const title = (input.title ?? '').trim() || `SyncroByt v${cleanVersion} is available`;
    const sha256 = (input.sha256 ?? '').trim().toUpperCase();
    const size =
      typeof input.size === 'number' && Number.isFinite(input.size) && input.size >= 0
        ? Math.floor(input.size)
        : 0;

    const release: AppUpdateRelease = {
      id: `upd_${crypto.randomUUID()}`,
      version: cleanVersion,
      title,
      notes,
      url,
      sha256,
      size,
      channel: (input.channel ?? 'stable').trim() || 'stable',
      minVersion: minVersionRaw || null,
      published: new Date().toISOString(),
      notify: input.notify !== false,
    };

    this.latest = release;
    this.history = [release, ...this.history.filter((entry) => entry.id !== release.id)].slice(0, 30);
    this.saveToDisk();
    return { ok: true, release };
  }

  deleteById(id: string): { ok: true } | { ok: false; status: number; error: string } {
    if (this.history.length <= 1) {
      return { ok: false, status: 409, error: 'Cannot delete the only active release.' };
    }
    const next = this.history.filter((entry) => entry.id !== id);
    if (next.length === this.history.length) {
      return { ok: false, status: 404, error: 'Update notification not found.' };
    }
    this.history = next;
    this.latest = next[0];
    this.saveToDisk();
    return { ok: true };
  }

  toManifestJson(): Record<string, unknown> {
    const r = this.latest;
    return {
      version: r.version,
      title: r.title,
      published: r.published,
      channel: r.channel,
      notes: r.notes,
      url: r.url,
      sha256: r.sha256,
      size: r.size,
      notify: r.notify,
      ...(r.minVersion ? { minVersion: r.minVersion } : {}),
    };
  }

  checkForClient(currentVersion?: string | null): {
    hasUpdate: boolean;
    required: boolean;
    latest: AppUpdateRelease;
    notifications: Array<{
      id: string;
      type: 'app_update';
      version: string;
      title: string;
      message: string;
      url: string;
      required: boolean;
      publishedAt: string;
    }>;
    inbox: Array<{
      id: string;
      type: 'app_update';
      version: string;
      title: string;
      message: string;
      url: string;
      sha256: string;
      size: number;
      required: boolean;
      isUpdate: boolean;
      publishedAt: string;
    }>;
  } {
    const latest = this.getLatest();
    const hasValidCurrent = Boolean(parseVersionTuple(currentVersion));
    const hasUpdate = hasValidCurrent
      ? compareVersionStrings(latest.version, currentVersion!) > 0
      : false;
    const required =
      hasValidCurrent && Boolean(latest.minVersion)
        ? compareVersionStrings(currentVersion!, latest.minVersion!) < 0
        : false;

    const notifications =
      latest.notify && (!hasValidCurrent || hasUpdate)
        ? [
            {
              id: latest.id,
              type: 'app_update' as const,
              version: latest.version,
              title: latest.title,
              message: latest.notes,
              url: latest.url,
              required,
              publishedAt: latest.published,
            },
          ]
        : [];

    const inbox = this.history
      .filter((entry) => entry.notify !== false)
      .slice(0, 15)
      .map((entry) => ({
        id: entry.id,
        type: 'app_update' as const,
        version: entry.version,
        title: entry.title,
        message: entry.notes,
        url: entry.url,
        sha256: entry.sha256,
        size: entry.size,
        required:
          hasValidCurrent && Boolean(entry.minVersion)
            ? compareVersionStrings(currentVersion!, entry.minVersion!) < 0
            : false,
        isUpdate: hasValidCurrent
          ? compareVersionStrings(entry.version, currentVersion!) > 0
          : false,
        publishedAt: entry.published,
      }));

    return { hasUpdate, required, latest, notifications, inbox };
  }
}
