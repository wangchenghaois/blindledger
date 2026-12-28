const UNIT = 1_000_000n;

export function shortAddr(value?: string | null, chars = 4): string {
  if (!value) return '—';
  return `${value.slice(0, 2 + chars)}…${value.slice(-chars)}`;
}

export function shortHash(value?: string | null): string {
  if (!value) return '—';
  return `${value.slice(0, 10)}…${value.slice(-6)}`;
}

/** Parse a human decimal amount (up to 6 decimals) into 6-decimal integer units. */
export function parseAmount6(input: string): bigint {
  const cleaned = input.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{0,6})?$/.test(cleaned)) {
    throw new Error('Enter a non-negative amount with up to 6 decimals.');
  }
  const [whole, frac = ''] = cleaned.split('.');
  return BigInt(whole) * UNIT + BigInt((frac + '000000').slice(0, 6));
}

/** Format 6-decimal integer units as a grouped decimal string. */
export function formatAmount6(value: bigint | null | undefined, decimals = 2): string {
  if (value === null || value === undefined) return '—';
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / UNIT;
  const frac = (abs % UNIT).toString().padStart(6, '0').slice(0, decimals);
  const wholeStr = whole.toLocaleString('en-US');
  return `${negative ? '-' : ''}${wholeStr}${decimals > 0 ? `.${frac}` : ''}`;
}

/** Convert basis points into a compact percentage string. */
export function formatBps(bps: number): string {
  return `${(bps / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
}

/** Parse a human percentage (e.g. "80" or "62.5") into basis points (8000 / 6250). */
export function parsePercentToBps(input: string): number {
  const cleaned = input.replace(/%/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Enter a percentage between 0 and 100 (up to 2 decimals).');
  }
  const [whole, frac = ''] = cleaned.split('.');
  const bps = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (bps <= 0 || bps > 10_000) {
    throw new Error('Percentage must be greater than 0 and at most 100.');
  }
  return bps;
}

export function formatTime(unixSeconds: bigint | number): string {
  const n = Number(unixSeconds);
  if (!n) return '—';
  const d = new Date(n * 1000);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

export function toChecksum(list: string[]): `0x${string}`[] {
  return list as `0x${string}`[];
}

function rawMessage(error: unknown): string {
  if (!error) return 'Unknown error';
  if (typeof error === 'string') return error;
  const e = error as {
    shortMessage?: string;
    details?: string;
    message?: string;
    cause?: { shortMessage?: string; message?: string };
  };
  return e.shortMessage || e.details || e.cause?.shortMessage || e.cause?.message || e.message || String(error);
}

/** Turn wallet / FHE / KMS errors into a short, human-readable message. */
export function friendlyError(error: unknown): string {
  const message = rawMessage(error);
  const lower = message.toLowerCase();

  if (
    lower.includes('user rejected') ||
    lower.includes('user denied') ||
    lower.includes('signing rejected') ||
    lower.includes('rejected the request')
  ) {
    return 'Request cancelled in wallet.';
  }

  if (
    lower.includes('not authorized') ||
    lower.includes('not entitled') ||
    lower.includes('not allowed') ||
    lower.includes('not on the acl') ||
    lower.includes('unauthorized') ||
    lower.includes('aclnotallowed') ||
    lower.includes('sender not allowed') ||
    lower.includes('no ciphertext') ||
    lower.includes('not allowed for decryption')
  ) {
    return 'Refused by Zama KMS: this account is not authorized to decrypt that value. Access is enforced on-chain by the ACL.';
  }

  if (lower.includes('insufficient funds')) {
    return 'Not enough tBNB for gas in this wallet.';
  }

  return message.length > 240 ? `${message.slice(0, 240)}…` : message;
}
