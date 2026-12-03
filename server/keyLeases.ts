import fs from 'node:fs';
import path from 'node:path';

export interface ActiveKeyLease {
  activationKey: string;
  deviceId: string;
  deviceName: string;
  userId: string;
  email: string;
  sessionJti: string;
  activatedAt: string;
}

interface PersistedKeyLeases {
  leases: ActiveKeyLease[];
}

export function normalizeLicenseKeyInput(raw: string | null | undefined): string {
  return (raw ?? '').trim().toUpperCase();
}

export class KeyLeaseStore {
  private readonly filePath: string | null;
  private leases: ActiveKeyLease[] = [];

  constructor(filePath?: string | null) {
    this.filePath =
      filePath === null
        ? null
        : filePath ?? path.resolve(process.cwd(), '.data', 'key-leases.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedKeyLeases>;
      if (Array.isArray(parsed.leases)) {
        this.leases = parsed.leases;
      }
    } catch {
      this.leases = [];
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify({ leases: this.leases } satisfies PersistedKeyLeases, null, 2),
      { encoding: 'utf8', mode: 0o600 }
    );
    fs.renameSync(tmpPath, this.filePath);
  }

  findByKey(rawKey: string | null | undefined): ActiveKeyLease | undefined {
    const cleanKey = normalizeLicenseKeyInput(rawKey);
    if (!cleanKey) return undefined;
    return this.leases.find((entry) => entry.activationKey === cleanKey);
  }

  findByDevice(deviceId: string | null | undefined): ActiveKeyLease | undefined {
    const clean = (deviceId ?? '').trim();
    if (!clean) return undefined;
    return this.leases.find((entry) => entry.deviceId === clean);
  }

  claimKey(input: {
    activationKey: string;
    deviceId: string;
    deviceName: string;
    userId: string;
    email: string;
    sessionJti: string;
  }): { lease: ActiveKeyLease; kickedPrevious: ActiveKeyLease | null } {
    const cleanKey = normalizeLicenseKeyInput(input.activationKey);
    const cleanDeviceId = input.deviceId.trim();
    const existingForKey = this.leases.find((entry) => entry.activationKey === cleanKey) ?? null;
    const kickedPrevious =
      existingForKey && existingForKey.deviceId !== cleanDeviceId ? existingForKey : null;

    // Ensure one active lease per activationKey and one active lease per deviceId.
    this.leases = this.leases.filter(
      (entry) => entry.activationKey !== cleanKey && entry.deviceId !== cleanDeviceId
    );

    const lease: ActiveKeyLease = {
      activationKey: cleanKey,
      deviceId: cleanDeviceId,
      deviceName: input.deviceName.trim().slice(0, 64) || 'Windows PC',
      userId: input.userId,
      email: input.email,
      sessionJti: input.sessionJti,
      activatedAt: new Date().toISOString(),
    };
    this.leases.push(lease);
    this.saveToDisk();

    return { lease, kickedPrevious };
  }

  releaseByKey(rawKey: string | null | undefined): boolean {
    const cleanKey = normalizeLicenseKeyInput(rawKey);
    if (!cleanKey) return false;
    const before = this.leases.length;
    this.leases = this.leases.filter((entry) => entry.activationKey !== cleanKey);
    if (this.leases.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  releaseByDevice(deviceId: string | null | undefined): boolean {
    const clean = (deviceId ?? '').trim();
    if (!clean) return false;
    const before = this.leases.length;
    this.leases = this.leases.filter((entry) => entry.deviceId !== clean);
    if (this.leases.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  releaseByUser(userId: string): boolean {
    const before = this.leases.length;
    this.leases = this.leases.filter((entry) => entry.userId !== userId);
    if (this.leases.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }
}
