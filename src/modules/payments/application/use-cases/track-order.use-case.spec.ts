import { describe, expect, it } from '@jest/globals';
import type { CheckoutSessionRepositoryPort } from '../../../checkout/domain/ports/checkout-session.repository.port.js';
import type { CheckoutSession } from '../../../checkout/domain/models/checkout-session.model.js';
import { hashTrackingToken } from '../../domain/tracking-token.js';
import type {
  ChargeRepositoryPort,
  TrackedPayment,
} from '../../domain/ports/charge.repository.port.js';
import { TrackOrderUseCase } from './track-order.use-case.js';

describe('TrackOrderUseCase', () => {
  it('niega el token de otra compra y responde al dueño', async () => {
    const payment: TrackedPayment = {
      reference: 'ref-1',
      status: 'APPROVED',
      amountInCents: 1000,
      gatewayTransactionId: 'gw-1',
      sessionId: 'session-1',
      trackingTokenHash: hashTrackingToken('token-propio'),
    };
    const useCase = new TrackOrderUseCase(charges(payment), sessions('customer-1'));

    await expect(useCase.read({ reference: 'ref-1', token: 'token-ajeno' })).resolves.toEqual({
      ok: false,
      error: 'FORBIDDEN',
    });
    await expect(useCase.read({ reference: 'ref-1', sessionId: 'otra-sesion' })).resolves.toEqual({
      ok: false,
      error: 'FORBIDDEN',
    });
    await expect(useCase.read({ reference: 'ref-1', token: 'token-propio' })).resolves.toEqual({
      ok: true,
      value: { reference: 'ref-1', status: 'APPROVED', amountInCents: 1000 },
    });
    await expect(
      useCase.read({ reference: 'ref-1', customerId: 'customer-1' }),
    ).resolves.toMatchObject({
      ok: true,
    });
    await expect(useCase.list('customer-1')).resolves.toEqual([
      { reference: 'ref-1', status: 'APPROVED', amountInCents: 1000 },
    ]);
    await expect(useCase.read({ reference: 'missing' })).resolves.toEqual({
      ok: false,
      error: 'NOT_FOUND',
    });
    await expect(
      useCase.read({ reference: 'ref-1', sessionId: 'session-1' }),
    ).resolves.toMatchObject({ ok: true });
    await expect(useCase.read({ reference: 'ref-1', customerId: 'otro' })).resolves.toEqual({
      ok: false,
      error: 'FORBIDDEN',
    });
  });
});

function charges(payment: TrackedPayment): ChargeRepositoryPort {
  return {
    findByIdempotencyKey: () => Promise.resolve(null),
    findByReference: () => Promise.resolve(null),
    reserve: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
    attach: () => Promise.resolve(),
    release: () => Promise.resolve(),
    settle: () => Promise.resolve(payment),
    listPending: () => Promise.resolve([]),
    listForCustomer: () => Promise.resolve([payment]),
    findTracked: (reference) => Promise.resolve(reference === payment.reference ? payment : null),
  };
}

function sessions(customerId: string): CheckoutSessionRepositoryPort {
  const session = { id: 'session-1', customerId } as CheckoutSession;
  return {
    create: () => Promise.resolve(session),
    findById: (id) => Promise.resolve(id === session.id ? session : null),
    upsertLine: () => Promise.resolve(session),
    updateLine: () => Promise.resolve(session),
    removeLine: () => Promise.resolve(session),
    saveContact: () => Promise.resolve(session),
    linkCustomer: () => Promise.resolve(session),
    saveDelivery: () => Promise.resolve(session),
  };
}
