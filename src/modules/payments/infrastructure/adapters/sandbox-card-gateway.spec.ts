import { describe, expect, it } from '@jest/globals';

import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import { cardIntegritySignature } from '../../domain/integrity.js';
import type { CardCharge } from '../../domain/models/gateway-transaction.model.js';
import { SandboxCardGateway } from './sandbox-card-gateway.js';

describe('SandboxCardGateway', () => {
  const gateway = new SandboxCardGateway();
  const charge: CardCharge = {
    reference: 'ref-1',
    amountInCents: 1000,
    currency: 'COP',
    customerEmail: 'ada@example.com',
    cardToken: 'tok_test',
    acceptanceToken: 'acc_test',
    installments: 1,
  };

  it('rechaza tokenización, cobro y consulta mientras no haya llaves', async () => {
    // El resultado no puede depender del .env de quien corre las pruebas.
    const previous = snapshotEnv();
    for (const key of Object.keys(previous)) delete process.env[key];
    try {
      expect(gateway.isConfigured()).toBe(false);
      await expect(gateway.getAcceptanceToken()).rejects.toBeInstanceOf(
        CardGatewayNotConfiguredError,
      );
      await expect(gateway.createCharge(charge)).rejects.toBeInstanceOf(
        CardGatewayNotConfiguredError,
      );
      await expect(gateway.findTransaction('tx-1')).rejects.toBeInstanceOf(
        CardGatewayNotConfiguredError,
      );
    } finally {
      restoreEnv(previous);
    }
  });

  it('firma el cobro y conserva el reto de autenticación', async () => {
    const previous = snapshotEnv();
    process.env.CARD_GATEWAY_BASE_URL = 'https://sandbox.example.test/';
    process.env.CARD_GATEWAY_PUBLIC_KEY = 'pub_test';
    process.env.CARD_GATEWAY_PRIVATE_KEY = 'prv_test';
    process.env.CARD_GATEWAY_INTEGRITY_SECRET = 'sec_test';
    const calls: { url: string; body?: string }[] = [];
    const original = global.fetch;
    global.fetch = ((url: string | URL, init?: RequestInit) => {
      calls.push({
        url: String(url),
        body: typeof init?.body === 'string' ? init.body : undefined,
      });
      if (String(url).includes('/merchants/')) {
        return Promise.resolve(
          json({ data: { presigned_acceptance: { acceptance_token: 'acc_test' } } }),
        );
      }
      if (String(url).endsWith('/missing')) return Promise.resolve(json({}, 404));
      if (String(url).endsWith('/down')) return Promise.resolve(json({}, 500));
      if (String(url).endsWith('/odd')) {
        return Promise.resolve(json({ data: { id: 'tx-odd', status: 'UNKNOWN' } }));
      }
      return Promise.resolve(
        json({
          data: {
            id: 'tx-9',
            status: 'PENDING',
            reference: 'ref-1',
            payment_method: { extra: { three_ds_auth: { three_ds_method_data: '<form></form>' } } },
          },
        }),
      );
    }) as typeof fetch;

    try {
      await expect(gateway.getAcceptanceToken()).resolves.toBe('acc_test');
      const paid = await gateway.createCharge(charge);
      expect(paid).toMatchObject({ id: 'tx-9', threeDsHtml: '<form></form>', status: 'PENDING' });
      const body = JSON.parse(calls[1]?.body ?? '{}') as Record<string, unknown>;
      expect(body.signature).toBe(cardIntegritySignature('ref-1', 1000, 'COP', 'sec_test'));
      expect(body).not.toHaveProperty('three_ds_auth_type');
      expect(calls[1]?.url).toBe('https://sandbox.example.test/v1/transactions');
      await gateway.createCharge({ ...charge, reference: 'https://evil.example/steal' });
      expect(calls.at(-1)?.url).toBe('https://sandbox.example.test/v1/transactions');
      expect(gateway.isConfigured()).toBe(true);
      await expect(gateway.findTransaction('missing')).resolves.toBeNull();
      await expect(gateway.findTransaction('down')).rejects.toThrow(
        'La pasarela no completó el cobro',
      );
      await expect(gateway.findTransaction('odd')).resolves.toMatchObject({ status: 'ERROR' });
      global.fetch = () => Promise.resolve(json({}, 500));
      await expect(gateway.createCharge(charge)).rejects.toThrow(
        'La pasarela no completó el cobro',
      );
      global.fetch = () => Promise.resolve(json({ data: {} }));
      await expect(gateway.getAcceptanceToken()).rejects.toBeInstanceOf(
        CardGatewayNotConfiguredError,
      );
    } finally {
      global.fetch = original;
      restoreEnv(previous);
    }
  });
});

function snapshotEnv(): Record<string, string | undefined> {
  return {
    CARD_GATEWAY_BASE_URL: process.env.CARD_GATEWAY_BASE_URL,
    CARD_GATEWAY_PUBLIC_KEY: process.env.CARD_GATEWAY_PUBLIC_KEY,
    CARD_GATEWAY_PRIVATE_KEY: process.env.CARD_GATEWAY_PRIVATE_KEY,
    CARD_GATEWAY_INTEGRITY_SECRET: process.env.CARD_GATEWAY_INTEGRITY_SECRET,
  };
}

function restoreEnv(previous: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function json(body: unknown, status = 200): Response {
  return { ok: status < 400, status, json: () => Promise.resolve(body) } as Response;
}
