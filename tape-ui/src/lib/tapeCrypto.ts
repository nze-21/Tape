export type Direction = 'long' | 'short';

export const PRICE_SCALE = 1_000_000n;
export const RBP_SCALE = 10_000;

/**
 * Scales a decimal price string by 1,000,000 (6 decimals) using pure string/BigInt math.
 * Matches tape.gno and demo/index.html exactly (e.g. "97450.50" -> "97450500000").
 */
export function parsePrice(raw: string): string {
  const s = String(raw).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) {
    throw new Error(`Invalid price: "${s}"`);
  }
  const [whole, fracRaw = ''] = s.split('.');
  if (fracRaw.length > 6) {
    throw new Error(`At most 6 decimal places allowed: "${s}"`);
  }
  const frac = fracRaw.padEnd(6, '0');
  const scaled = BigInt(whole + frac);
  if (scaled <= 0n) {
    throw new Error('Prices must be positive');
  }
  return scaled.toString();
}

/**
 * Formats a 6-decimal scaled integer price into a readable decimal string.
 * e.g. "97450500000" -> "97,450.50" (compact) or "97450.500000" (exact).
 */
export function formatPrice(scaled: string | number | bigint, exact = false): string {
  const n = BigInt(scaled || 0);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const whole = abs / PRICE_SCALE;
  const frac = (abs % PRICE_SCALE).toString().padStart(6, '0');
  if (exact) {
    return `${neg ? '-' : ''}${whole.toString()}.${frac}`;
  }
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmedFrac = frac.replace(/0+$/, '');
  const displayFrac = trimmedFrac.length < 2 ? frac.slice(0, 2) : trimmedFrac;
  return `${neg ? '-' : ''}${wholeFormatted}.${displayFrac}`;
}

/**
 * Formats R in basis points (10000 bp = 1.00R) matching tape.gno's integer truncation.
 * e.g. 17576 -> "+1.75R", -10000 -> "-1.00R", 0 -> "0.00R".
 */
export function formatR(rbp: number, showPlus = true): string {
  if (!Number.isFinite(rbp) || rbp === 0) return '0.00R';
  const neg = rbp < 0;
  const abs = Math.abs(Math.trunc(rbp));
  const whole = Math.floor(abs / RBP_SCALE);
  const frac = Math.floor((abs % RBP_SCALE) / 100);
  const fracStr = frac < 10 ? `0${frac}` : String(frac);
  const sign = neg ? '-' : showPlus ? '+' : '';
  return `${sign}${whole}.${fracStr}R`;
}

export function formatStreak(streak: number): string {
  if (streak > 0) return `+${streak}`;
  return String(streak);
}

export function shortenAddress(addr: string): string {
  if (!addr || addr.length <= 16) return addr;
  return `${addr.slice(0, 10)}...${addr.slice(-6)}`;
}

export function formatUnixTime(unixSec: number): string {
  if (!unixSec) return '—';
  try {
    const d = new Date(unixSec * 1000);
    return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  } catch {
    return String(unixSec);
  }
}

/**
 * Exact canonical string hashed by tape.gno:
 * pair|direction|entry|stopLoss|takeProfit|salt
 */
export function canonicalString(
  pair: string,
  direction: Direction,
  entry: string,
  stopLoss: string,
  takeProfit: string,
  salt: string,
): string {
  return `${pair}|${direction}|${entry}|${stopLoss}|${takeProfit}|${salt}`;
}

/**
 * Client-side SHA-256 hex digest using WebCrypto.
 */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Mirrors tape.gno's validateSetup so a trader cannot seal a setup they cannot later reveal.
 */
export function validateSetup(
  pair: string,
  direction: Direction,
  entry: string,
  stopLoss: string,
  takeProfit: string,
): void {
  if (!pair.trim()) {
    throw new Error('Pair must not be empty (e.g. BTCUSDT)');
  }
  if (direction !== 'long' && direction !== 'short') {
    throw new Error('Direction must be "long" or "short"');
  }
  const e = BigInt(entry);
  const sl = BigInt(stopLoss);
  const tp = BigInt(takeProfit);
  if (e <= 0n || sl <= 0n || tp <= 0n) {
    throw new Error('Entry, stop loss, and take profit must be positive');
  }
  if (direction === 'long') {
    if (sl >= e) throw new Error('For a long, stop loss must be below entry');
    if (tp <= e) throw new Error('For a long, take profit must be above entry');
  } else {
    if (tp >= e) throw new Error('For a short, take profit must be below entry');
    if (sl <= e) throw new Error('For a short, stop loss must be above entry');
  }
}

export function generateRandomSalt(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return (
    'salt-' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}
