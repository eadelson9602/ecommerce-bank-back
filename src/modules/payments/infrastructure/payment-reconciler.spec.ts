import { describe, expect, it } from '@jest/globals';
import type { CardGatewayPort } from '../domain/ports/card-gateway.port.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
} from '../domain/ports/charge.repository.port.js';
import { PaymentReconciler } from './payment-reconciler.js';

describe('PaymentReconciler', () => {
  it('cierra los pendientes con el id guardado y no arranca el reloj en pruebas', async () => {
    const pending = payment('gw-1', 'https://evil.example/hook');
    const charges = chargesFor([pending, payment(null)]);
    const gateway = gatewayFor();
    const reconciler = new PaymentReconciler(charges, gateway);
    reconciler.onModuleInit();

    await reconciler.tick();

    expect(charges.settled).toEqual([
      { reference: 'https://evil.example/hook', status: 'APPROVED' },
    ]);
    expect(charges.expiredChecks).toBe(1);
    expect(gateway.ids).toEqual(['gw-1']);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    reconciler.onModuleInit();
    reconciler.onModuleDestroy();
    process.env.NODE_ENV = previous;
  });
});

function payment(gatewayTransactionId: string | null, reference = 'ref-1'): CheckoutPayment {
  return { reference, status: 'PENDING', amountInCents: 1000, gatewayTransactionId };
}

function chargesFor(rows: CheckoutPayment[]): ChargeRepositoryPort & {
  settled: { reference: string; status: string }[];
  expiredChecks: number;
} {
  const settled: { reference: string; status: string }[] = [];
  const state = {
    settled,
    expiredChecks: 0,
    findByIdempotencyKey: () => Promise.resolve(null),
    findByReference: () => Promise.resolve(null),
    reserve: () => Promise.resolve('CHECKOUT_NOT_FOUND' as const),
    attach: () => Promise.resolve(),
    release: () => Promise.resolve(),
    releaseExpired: () => {
      state.expiredChecks += 1;
      return Promise.resolve(0);
    },
    settle: (reference: string, status: CheckoutPayment['status']) => {
      settled.push({ reference, status });
      return Promise.resolve({ ...rows[0], reference, status });
    },
    listPending: () => Promise.resolve(rows),
    listForCustomer: () => Promise.resolve([]),
    findTracked: () => Promise.resolve(null),
  };
  return state;
}

function gatewayFor(): CardGatewayPort & { ids: string[] } {
  const ids: string[] = [];
  return {
    ids,
    isConfigured: () => true,
    getAcceptanceToken: () => Promise.resolve('acc'),
    createCharge: () => Promise.resolve({ id: 'gw', reference: 'ref-1', status: 'PENDING' }),
    findTransaction: (id) => {
      if (id.includes('http')) return Promise.reject(new Error('url de cliente'));
      ids.push(id);
      return Promise.resolve({ id, reference: 'ref-1', status: 'APPROVED' });
    },
  };
}
