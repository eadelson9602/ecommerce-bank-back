import { describe, expect, it } from '@jest/globals';
import { cardEventChecksum } from '../../domain/event-signature.js';
import type { ChargeRepositoryPort } from '../../domain/ports/charge.repository.port.js';
import { ReceiveCardEventUseCase } from './receive-card-event.use-case.js';

describe('ReceiveCardEventUseCase', () => {
  it('cierra el pago con una firma válida y ignora una firma ajena', async () => {
    const charges = recordingCharges();
    const useCase = new ReceiveCardEventUseCase(charges);
    process.env.CARD_GATEWAY_EVENTS_SECRET = 'events-secret';

    await expect(useCase.execute(signed('APPROVED', 'events-secret'))).resolves.toEqual({
      ok: true,
      value: { received: true },
    });
    await expect(useCase.execute(signed('APPROVED', 'otra'))).resolves.toEqual({
      ok: false,
      error: 'INVALID_SIGNATURE',
    });

    expect(charges.settled).toEqual([{ reference: 'ref-1', status: 'APPROVED' }]);
    delete process.env.CARD_GATEWAY_EVENTS_SECRET;
  });
});

function signed(status: string, secret: string): unknown {
  const values = ['tx-1', status, '1000'];
  return {
    event: 'transaction.updated',
    data: { transaction: { id: 'tx-1', status, amount_in_cents: 1000, reference: 'ref-1' } },
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum: cardEventChecksum(values, '10', secret),
    },
    timestamp: 10,
  };
}

function recordingCharges(): ChargeRepositoryPort & {
  settled: { reference: string; status: string }[];
} {
  const settled: { reference: string; status: string }[] = [];
  const payment = {
    reference: 'ref-1',
    status: 'APPROVED' as const,
    amountInCents: 1000,
    gatewayTransactionId: 'tx-1',
  };
  return {
    settled,
    findByIdempotencyKey: () => Promise.resolve(null),
    findByReference: () => Promise.resolve(null),
    reserve: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
    attach: () => Promise.resolve(),
    release: () => Promise.resolve(),
    settle: (reference, status) => {
      settled.push({ reference, status });
      return Promise.resolve(payment);
    },
    listPending: () => Promise.resolve([]),
    listForCustomer: () => Promise.resolve([]),
    findTracked: () => Promise.resolve(null),
  };
}
