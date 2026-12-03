export interface PublicPaymentConfig {
  provider: string;
  qrCodeUrl: string;
  amountUsd: number;
  amountIqd: number;
  priceDisplay: string;
  configured: boolean;
}

export interface ServerPaymentConfig extends PublicPaymentConfig {
  receiverPhone: string;
}

export function normalizeIraqPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[\u0660-\u0669]/g, (char) =>
    String(char.charCodeAt(0) - 0x0660)
  ).replace(/[\u06F0-\u06F9]/g, (char) =>
    String(char.charCodeAt(0) - 0x06f0)
  ).replace(/\D/g, '');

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

export function getManualPaymentConfig(
  env: NodeJS.ProcessEnv = process.env
): ServerPaymentConfig {
  const receiver = normalizeIraqPhone(env.FIB_RECEIVER_PHONE);
  const qrCodeUrl = env.FIB_QR_URL?.trim() || '/fib-qr.png';
  const parsedUsd = Number(env.FIB_MIN_USD);
  const parsedIqd = Number(env.FIB_MIN_IQD);
  const amountUsd = Number.isFinite(parsedUsd) && parsedUsd > 0 ? parsedUsd : 3;
  const amountIqd = Number.isFinite(parsedIqd) && parsedIqd > 0 ? parsedIqd : 3900;

  return {
    provider: 'FIB',
    qrCodeUrl,
    receiverPhone: receiver
      ? `+964 ${receiver.slice(0, 3)} ${receiver.slice(3, 6)} ${receiver.slice(6)}`
      : '',
    amountUsd,
    amountIqd,
    priceDisplay: `$${amountUsd} / ${amountIqd.toLocaleString('en-US')} IQD`,
    configured: Boolean(qrCodeUrl || receiver),
  };
}

export function toPublicPaymentConfig(
  config: PublicPaymentConfig | ServerPaymentConfig
): PublicPaymentConfig {
  return {
    provider: config.provider,
    qrCodeUrl: config.qrCodeUrl,
    amountUsd: config.amountUsd,
    amountIqd: config.amountIqd,
    priceDisplay: config.priceDisplay,
    configured: config.configured,
  };
}
