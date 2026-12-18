import { describe, expect, it } from '@jest/globals';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import type { CheckoutSession } from '../../../checkout/domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../../checkout/domain/ports/checkout-session.repository.port.js';
import type {
  CheckoutPayment,
  ChargeRepositoryPort,
} from '../../domain/ports/charge.repository.port.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';
import { ChargeCheckoutUseCase } from './charge-checkout.use-case.js';

describe('ChargeCheckoutUseCase', () => {
  it('deja un solo pendiente cuando dos cobros piden la última unidad', async () => {
    const charges = oneUnit();
    const gateway = countingGateway();
    const useCase = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);

    const [first, second] = await Promise.all([
      useCase.execute(input('key-1')),
      useCase.execute(input('key-2')),
    ]);
    const results = [first, second];

    const paid = results.find((result) => result.ok);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results).toContainEqual({ ok: false, error: 'OUT_OF_STOCK' });
    expect(paid?.ok && paid.value.amountInCents).toBe(3_130_000);
    expect(gateway.calls).toBe(1);
    expect(charges.held).toBe(1);
  });

  it('repite la misma clave sin reservar otra vez', async () => {
    const charges = oneUnit();
    const gateway = countingGateway();
    const useCase = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);
    const first = await useCase.execute(input('key-1'));
    const second = await useCase.execute(input('key-1'));

    expect(second).toEqual(first);
    expect(gateway.calls).toBe(1);
  });

  it('no reserva ni llama a la pasarela si no está configurada', async () => {
    const charges = oneUnit();
    const gateway = countingGateway();
    gateway.configured = false;
    const useCase = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);

    await expect(useCase.execute(input('key-1'))).resolves.toEqual({
      ok: false,
      error: 'GATEWAY_NOT_CONFIGURED',
    });
    expect(gateway.calls).toBe(0);
    expect(charges.held).toBe(0);
  });

  it('libera la reserva si el cobro no llega a la pasarela', async () => {
    const charges = oneUnit();
    const gateway = countingGateway();
    gateway.failCharge = true;
    const useCase = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);

    await expect(useCase.execute(input('key-1'))).resolves.toEqual({
      ok: false,
      error: 'GATEWAY_NOT_CONFIGURED',
    });
    expect(charges.held).toBe(0);
  });

  it('pide la entrega, rechaza el cobro y consulta el estado en vivo', async () => {
    await exerciseEdges();
  });
});

async function exerciseEdges(): Promise<void> {
  const charges = oneUnit();
  const gateway = countingGateway();
  const missing = new ChargeCheckoutUseCase(sessionRepo(null), charges, gateway);
  await expect(missing.execute(input('key-1'))).resolves.toEqual({
    ok: false,
    error: 'CHECKOUT_NOT_FOUND',
  });
  await expect(missing.execute({ ...input('key-1'), sessionId: undefined })).resolves.toEqual({
    ok: false,
    error: 'CHECKOUT_NOT_FOUND',
  });
  const incomplete = new ChargeCheckoutUseCase(sessionRepo('empty'), charges, gateway);
  await expect(incomplete.execute(input('key-1'))).resolves.toEqual({
    ok: false,
    error: 'DELIVERY_REQUIRED',
  });
  gateway.failGeneric = true;
  const rejected = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);
  await expect(rejected.execute(input('key-9'))).resolves.toEqual({
    ok: false,
    error: 'GATEWAY_REJECTED',
  });
  gateway.failGeneric = false;
  const useCase = new ChargeCheckoutUseCase(sessionRepo(), charges, gateway);
  const paid = await useCase.execute(input('key-live'));
  if (!paid.ok) throw new Error('esperado');
  gateway.live = {
    id: 'gw-1',
    reference: paid.value.reference,
    status: 'APPROVED',
    threeDsHtml: '<form></form>',
  };
  await expect(useCase.read('s1', paid.value.reference)).resolves.toMatchObject({
    ok: true,
    value: { status: 'APPROVED', threeDsHtml: '<form></form>' },
  });
  gateway.findThrows = true;
  await expect(useCase.read('s1', paid.value.reference)).resolves.toMatchObject({
    ok: true,
    value: { status: 'APPROVED' },
  });
  await expect(useCase.read(undefined, paid.value.reference)).resolves.toEqual({
    ok: false,
    error: 'CHECKOUT_NOT_FOUND',
  });
  await expect(useCase.read('s1', 'missing')).resolves.toEqual({
    ok: false,
    error: 'CHECKOUT_NOT_FOUND',
  });
  await expect(useCase.readLatest(undefined)).resolves.toEqual({ ok: true, value: null });
  await expect(useCase.readLatest('s1')).resolves.toMatchObject({
    ok: true,
    value: { reference: paid.value.reference, productId: 'p1' },
  });
  await expect(useCase.readLatest('otra')).resolves.toEqual({ ok: true, value: null });
}

function input(idempotencyKey: string) {
  return {
    sessionId: 's1',
    idempotencyKey,
    cardToken: 'tok_test',
    acceptanceToken: 'acc_test',
  };
}

function sessionRepo(mode?: 'empty' | null): CheckoutSessionRepositoryPort {
  const session =
    mode === null
      ? null
      : ({
          id: 's1',
          lines: mode === 'empty' ? [] : [{ productId: 'p1', quantity: 1 }],
          productSubtotalInCents: 1_850_000,
          guestEmail: mode === 'empty' ? null : 'ada@example.com',
          addressLine: 'Calle 1',
          city: 'Bogotá',
          region: 'Cundinamarca',
          customerId: null,
          shippingMethod: mode === 'empty' ? null : 'URBAN',
        } as CheckoutSession);
  return {
    create: () => Promise.resolve(session),
    findById: () => Promise.resolve(session),
    upsertLine: () => Promise.resolve(session),
    updateLine: () => Promise.resolve(session),
    removeLine: () => Promise.resolve(session),
    saveContact: () => Promise.resolve(session),
    linkCustomer: () => Promise.resolve(session),
    saveDelivery: () => Promise.resolve(session),
  };
}

function oneUnit(): ChargeRepositoryPort & { held: number } {
  let held = 0;
  let chain = Promise.resolve();
  const payments = new Map<string, CheckoutPayment>();
  const repo = {
    get held() {
      return held;
    },
    findByIdempotencyKey(key: string) {
      return Promise.resolve(payments.get(key) ?? null);
    },
    findByReference(reference: string) {
      return Promise.resolve(
        [...payments.values()].find((payment) => payment.reference === reference) ?? null,
      );
    },
    findLatestBySession(sessionId: string) {
      if (sessionId !== 's1') return Promise.resolve(null);
      const latest = [...payments.values()].at(-1);
      return Promise.resolve(latest ? { ...latest, productId: 'p1' } : null);
    },
    reserve(input: Parameters<ChargeRepositoryPort['reserve']>[0]) {
      const run = chain.then(() => {
        const quantity = input.lines.reduce((sum, line) => sum + line.quantity, 0);
        if (held + quantity > 1) return 'OUT_OF_STOCK' as const;
        held += quantity;
        const payment = {
          reference: input.reference,
          status: 'PENDING' as const,
          amountInCents: input.amountInCents,
          gatewayTransactionId: null,
          threeDsHtml: null,
        };
        payments.set(input.idempotencyKey, payment);
        return payment;
      });
      chain = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    attach(reference: string, id: string) {
      for (const [key, payment] of payments) {
        if (payment.reference === reference) {
          payments.set(key, { ...payment, gatewayTransactionId: id });
        }
      }
      return Promise.resolve();
    },
    release(reference: string) {
      for (const [key, payment] of payments) {
        if (payment.reference === reference) payments.delete(key);
      }
      held = 0;
      return Promise.resolve();
    },
    settle(reference: string, status: CheckoutPayment['status']) {
      let found: CheckoutPayment | undefined;
      for (const [key, payment] of payments) {
        if (payment.reference !== reference) continue;
        const next =
          payment.status === 'PENDING' && status !== 'PENDING' ? { ...payment, status } : payment;
        payments.set(key, next);
        found = next;
      }
      return Promise.resolve(found ?? 'NOT_FOUND');
    },
    listPending() {
      return Promise.resolve(
        [...payments.values()].filter((payment) => payment.status === 'PENDING'),
      );
    },
    listForCustomer() {
      return Promise.resolve([]);
    },
    findTracked(reference: string) {
      const payment = [...payments.values()].find((item) => item.reference === reference);
      if (!payment) return Promise.resolve(null);
      return Promise.resolve({ ...payment, sessionId: 's1', trackingTokenHash: null });
    },
  };
  return repo;
}

function countingGateway(): CardGatewayPort & {
  calls: number;
  configured: boolean;
  failCharge: boolean;
  failGeneric: boolean;
  findThrows: boolean;
  live: { id: string; reference: string; status: 'APPROVED'; threeDsHtml: string } | null;
} {
  return {
    calls: 0,
    configured: true,
    failCharge: false,
    failGeneric: false,
    findThrows: false,
    live: null,
    isConfigured() {
      return this.configured;
    },
    getAcceptanceToken: () => Promise.resolve('acc'),
    createCharge() {
      this.calls += 1;
      if (this.failCharge) return Promise.reject(new CardGatewayNotConfiguredError());
      if (this.failGeneric) return Promise.reject(new Error('red'));
      return Promise.resolve({
        id: 'gw-1',
        reference: 'ref',
        status: 'PENDING',
        threeDsHtml: null,
      });
    },
    findTransaction() {
      if (this.findThrows) return Promise.reject(new Error('red'));
      return Promise.resolve(this.live);
    },
  };
}
