import { Injectable } from '@nestjs/common';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import { cardIntegritySignature } from '../../domain/integrity.js';
import type {
  CardCharge,
  GatewayTransaction,
} from '../../domain/models/gateway-transaction.model.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

const STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const;

const GATEWAY_TIMEOUT_MS = 10_000;

@Injectable()
export class SandboxCardGateway implements CardGatewayPort {
  isConfigured(): boolean {
    return Boolean(baseUrl() && privateKey() && integritySecret());
  }

  async getAcceptanceToken(): Promise<string> {
    const base = baseUrl();
    const publicKey = process.env.CARD_GATEWAY_PUBLIC_KEY ?? '';
    if (!base || !publicKey) throw new CardGatewayNotConfiguredError();
    const response = await fetch(`${base}/v1/merchants/${publicKey}`, {
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
    if (!response.ok) throw new CardGatewayNotConfiguredError();
    const token = acceptanceToken(await response.json());
    if (!token) throw new CardGatewayNotConfiguredError();
    return token;
  }

  async createCharge(charge: CardCharge): Promise<GatewayTransaction> {
    const base = baseUrl();
    const key = privateKey();
    const secret = integritySecret();
    if (!base || !key || !secret) throw new CardGatewayNotConfiguredError();
    const response = await fetch(`${base}/v1/transactions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(chargeBody(charge, secret)),
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error('La pasarela no completó el cobro');
    return readTransaction(await response.json(), charge.reference);
  }

  async findTransaction(id: string): Promise<GatewayTransaction | null> {
    const base = baseUrl();
    const key = privateKey();
    if (!base || !key) throw new CardGatewayNotConfiguredError();
    const response = await fetch(`${base}/v1/transactions/${id}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('La pasarela no completó el cobro');
    return readTransaction(await response.json(), id);
  }
}

function chargeBody(charge: CardCharge, secret: string): Record<string, unknown> {
  return {
    amount_in_cents: charge.amountInCents,
    currency: charge.currency,
    customer_email: charge.customerEmail,
    reference: charge.reference,
    acceptance_token: charge.acceptanceToken,
    signature: cardIntegritySignature(
      charge.reference,
      charge.amountInCents,
      charge.currency,
      secret,
    ),
    payment_method: { type: 'CARD', token: charge.cardToken, installments: charge.installments },
  };
}

function readTransaction(body: unknown, fallbackReference: string): GatewayTransaction {
  const data = nested(body, 'data');
  const id = text(data, 'id');
  if (!id) throw new Error('La pasarela no completó el cobro');
  return {
    id,
    reference: text(data, 'reference') || fallbackReference,
    status: gatewayStatus(data.status),
    threeDsHtml: threeDsHtml(data),
  };
}

function gatewayStatus(value: unknown): GatewayTransaction['status'] {
  if (typeof value === 'string' && STATUSES.includes(value as (typeof STATUSES)[number])) {
    return value as GatewayTransaction['status'];
  }
  return 'ERROR';
}

function threeDsHtml(data: Record<string, unknown>): string | null {
  const method = nested(data, 'payment_method');
  const extra = nested(method, 'extra');
  const auth = nested(extra, 'three_ds_auth');
  const html = auth.three_ds_method_data;
  return typeof html === 'string' ? html : null;
}

function acceptanceToken(body: unknown): string {
  const data = nested(body, 'data');
  const acceptance = nested(data, 'presigned_acceptance');
  return text(acceptance, 'acceptance_token');
}

function nested(value: unknown, key: string): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {};
  const child = (value as Record<string, unknown>)[key];
  if (!child || typeof child !== 'object') return {};
  return child as Record<string, unknown>;
}

function text(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === 'string' ? value : '';
}

function baseUrl(): string {
  return (process.env.CARD_GATEWAY_BASE_URL ?? '').replace(/\/$/, '');
}

function privateKey(): string {
  return process.env.CARD_GATEWAY_PRIVATE_KEY ?? '';
}

function integritySecret(): string {
  return process.env.CARD_GATEWAY_INTEGRITY_SECRET ?? '';
}
