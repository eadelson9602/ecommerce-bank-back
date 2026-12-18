import { describe, expect, it } from '@jest/globals';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { GetCheckoutSessionUseCase } from '../../../checkout/application/use-cases/get-checkout-session.use-case.js';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import { TrackOrderUseCase } from '../../../payments/application/use-cases/track-order.use-case.js';
import { ListDeliveriesByReferenceUseCase } from '../../application/use-cases/list-deliveries-by-reference.use-case.js';
import { OrdersController } from './orders.controller.js';

describe('OrdersController', () => {
  it('exige sesión y, con cuenta, responde una lista vacía', async () => {
    const missing = await controller({
      execute: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' as const }),
    });
    await expect(missing.list({ headers: {} } as Request)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const signed = await controller({
      execute: () =>
        Promise.resolve({ ok: true as const, value: { id: 'c1', email: 'ada@example.com' } }),
    });
    await expect(
      signed.list({ headers: { cookie: 'customer_session=token' } } as Request),
    ).resolves.toEqual([]);

    await expect(
      signed.read({ headers: {} } as Request, 'ref-1', 'token-ajeno'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const absent = await controller(
      {
        execute: () =>
          Promise.resolve({ ok: true as const, value: { id: 'c1', email: 'ada@example.com' } }),
      },
      () => Promise.resolve({ ok: false as const, error: 'NOT_FOUND' as const }),
    );
    await expect(absent.read({ headers: {} } as Request, 'ref-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const guestWithSession = await controller(
      {
        execute: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' as const }),
      },
      () =>
        Promise.resolve({
          ok: true as const,
          value: { reference: 'ref-1', status: 'APPROVED' as const, amountInCents: 1000 },
        }),
      true,
    );
    await expect(
      guestWithSession.list({ headers: { cookie: 'checkout_session=s1' } } as Request),
    ).resolves.toEqual([]);
    await expect(
      guestWithSession.read({ headers: { cookie: 'checkout_session=s1' } } as Request, 'ref-1'),
    ).resolves.toMatchObject({ reference: 'ref-1', delivery: null });
  });
});

async function controller(
  current: { execute: CurrentCustomerUseCase['execute'] },
  read: TrackOrderUseCase['read'] = () =>
    Promise.resolve({ ok: false as const, error: 'FORBIDDEN' as const }),
  withExtras = false,
): Promise<OrdersController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [OrdersController],
    providers: [
      { provide: CurrentCustomerUseCase, useValue: current },
      {
        provide: TrackOrderUseCase,
        useValue: { list: () => Promise.resolve([]), read },
      },
      ...(withExtras
        ? [
            {
              provide: ListDeliveriesByReferenceUseCase,
              useValue: { execute: () => Promise.resolve({ ok: true as const, value: [] }) },
            },
            {
              provide: GetCheckoutSessionUseCase,
              useValue: {
                execute: () =>
                  Promise.resolve({
                    ok: true as const,
                    value: { id: 's1', customerId: 'c1' },
                  }),
              },
            },
          ]
        : []),
    ],
  }).compile();
  return moduleRef.get(OrdersController);
}
