import { describe, expect, it } from '@jest/globals';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import { TrackOrderUseCase } from '../../../payments/application/use-cases/track-order.use-case.js';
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
  });
});

async function controller(
  current: { execute: CurrentCustomerUseCase['execute'] },
  read: TrackOrderUseCase['read'] = () =>
    Promise.resolve({ ok: false as const, error: 'FORBIDDEN' as const }),
): Promise<OrdersController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [OrdersController],
    providers: [
      { provide: CurrentCustomerUseCase, useValue: current },
      {
        provide: TrackOrderUseCase,
        useValue: { list: () => Promise.resolve([]), read },
      },
    ],
  }).compile();
  return moduleRef.get(OrdersController);
}
