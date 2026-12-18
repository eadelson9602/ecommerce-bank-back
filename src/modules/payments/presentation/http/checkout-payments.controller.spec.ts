import { describe, expect, it } from '@jest/globals';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { ChargeCheckoutUseCase } from '../../application/use-cases/charge-checkout.use-case.js';
import { CheckoutPaymentsController } from './checkout-payments.controller.js';

describe('CheckoutPaymentsController', () => {
  it('responde 409 sin filtrar el token y 503 si la pasarela no está', async () => {
    const controller = await build({
      execute: (input: { cardToken: string }) => {
        expect(input.cardToken).toBe('tok_test');
        return Promise.resolve({ ok: false as const, error: 'OUT_OF_STOCK' as const });
      },
    });
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;

    await expect(controller.pay(request, 'short', body())).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      controller.pay(request, 'idem-key-1', { ...body(), cardToken: '4242424242424242' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.pay(request, 'idem-key-1', body())).rejects.toBeInstanceOf(
      ConflictException,
    );

    const unavailable = await build({
      execute: () =>
        Promise.resolve({ ok: false as const, error: 'GATEWAY_NOT_CONFIGURED' as const }),
    });
    await expect(unavailable.pay(request, 'idem-key-1', body())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('no entrega una transacción de otra sesión', async () => {
    const controller = await build({
      read: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
    });

    await expect(
      controller.read({ headers: { cookie: 'checkout_session=other' } } as Request, 'ref-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('traduce entrega, cobro y sesión a la respuesta http', async () => {
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;
    const paid = await build({
      execute: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            reference: 'ref-1',
            status: 'PENDING' as const,
            amountInCents: 1000,
            gatewayTransactionId: 'gw-1',
            threeDsHtml: '<form></form>',
          },
        }),
      read: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            reference: 'ref-1',
            status: 'APPROVED' as const,
            amountInCents: 1000,
            gatewayTransactionId: 'gw-1',
            threeDsHtml: null,
          },
        }),
    });
    await expect(paid.pay(request, 'idem-key-1', body())).resolves.toEqual({
      reference: 'ref-1',
      status: 'PENDING',
      amountInCents: 1000,
      threeDsHtml: '<form></form>',
      trackingToken: null,
    });
    await expect(paid.read(request, 'ref-1')).resolves.toMatchObject({ status: 'APPROVED' });

    const rejected = await build({
      execute: () => Promise.resolve({ ok: false as const, error: 'GATEWAY_REJECTED' as const }),
    });
    await expect(rejected.pay(request, 'idem-key-1', body())).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    const delivery = await build({
      execute: () => Promise.resolve({ ok: false as const, error: 'DELIVERY_REQUIRED' as const }),
    });
    await expect(delivery.pay(request, 'idem-key-1', body())).rejects.toBeInstanceOf(
      BadRequestException,
    );
    const missing = await build({
      execute: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
    });
    await expect(missing.pay(request, 'idem-key-1', body())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('CheckoutPaymentsController.latest', () => {
  it('recupera la última transacción de la sesión o null si aún no hay cobro', async () => {
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;
    const paid = await build({
      readLatest: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            reference: 'ref-1',
            status: 'APPROVED' as const,
            amountInCents: 1000,
            gatewayTransactionId: 'gw-1',
            threeDsHtml: null,
            productId: 'p1',
          },
        }),
    });
    await expect(paid.latest(request)).resolves.toEqual({
      payment: {
        reference: 'ref-1',
        status: 'APPROVED',
        amountInCents: 1000,
        threeDsHtml: null,
        trackingToken: null,
        productId: 'p1',
      },
    });

    const emptyLatest = await build({
      readLatest: () => Promise.resolve({ ok: true as const, value: null }),
    });
    await expect(emptyLatest.latest(request)).resolves.toEqual({ payment: null });
  });
});

function body() {
  return { cardToken: 'tok_test', acceptanceToken: 'acc_test' };
}

async function build(useCase: Partial<ChargeCheckoutUseCase>): Promise<CheckoutPaymentsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutPaymentsController],
    providers: [{ provide: ChargeCheckoutUseCase, useValue: useCase }],
  }).compile();
  return moduleRef.get(CheckoutPaymentsController);
}
