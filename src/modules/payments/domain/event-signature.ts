import { createHash, timingSafeEqual } from 'node:crypto';
import type { GatewayTransaction } from './models/gateway-transaction.model.js';

const STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const;
const DEFAULT_MAX_SKEW_MS = 24 * 60 * 60 * 1000;
const EPOCH_FLOOR_SECONDS = 1_000_000_000;

export type CardEvent = {
  event: string;
  reference: string;
  status: GatewayTransaction['status'];
};

export function cardEventChecksum(
  values: readonly string[],
  timestamp: string,
  secret: string,
): string {
  return createHash('sha256')
    .update(`${values.join('')}${timestamp}${secret}`)
    .digest('hex');
}

export function readCardEvent(
  body: unknown,
  secret: string,
  options?: { nowMs?: number; maxSkewMs?: number },
): CardEvent | 'INVALID' {
  const root = record(body);
  const signature = record(root.signature);
  const properties = strings(signature.properties);
  const checksum = text(signature.checksum);
  const timestamp = scalar(root.timestamp);
  const values = properties.map((path) => readPath(root.data, path));
  const expected = cardEventChecksum(values, timestamp, secret);
  if (!secret || !sameHex(expected, checksum)) return 'INVALID';
  if (
    !freshTimestamp(
      timestamp,
      options?.nowMs ?? Date.now(),
      options?.maxSkewMs ?? DEFAULT_MAX_SKEW_MS,
    )
  ) {
    return 'INVALID';
  }
  const transaction = record(record(root.data).transaction);
  const reference = text(transaction.reference);
  const status = paymentStatus(transaction.status);
  if (!reference || !status) return 'INVALID';
  return { event: text(root.event), reference, status };
}

function freshTimestamp(raw: string, nowMs: number, maxSkewMs: number): boolean {
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric < EPOCH_FLOOR_SECONDS) return true;
  const eventMs = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  return Math.abs(nowMs - eventMs) <= maxSkewMs;
}

function sameHex(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

function paymentStatus(value: unknown): GatewayTransaction['status'] | null {
  if (typeof value === 'string' && STATUSES.includes(value as (typeof STATUSES)[number])) {
    return value as GatewayTransaction['status'];
  }
  return null;
}

function readPath(root: unknown, path: string): string {
  let current = root;
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object') return '';
    current = (current as Record<string, unknown>)[part];
  }
  return scalar(current);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {};
  return value as Record<string, unknown>;
}

function scalar(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}
