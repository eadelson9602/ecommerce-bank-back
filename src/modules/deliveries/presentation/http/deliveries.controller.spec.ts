import { describe, expect, it } from '@jest/globals';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import { TrackOrderUseCase } from '../../../payments/application/use-cases/track-order.use-case.js';
import { ListDeliveriesByReferenceUseCase } from '../../application/use-cases/list-deliveries-by-reference.use-case.js';
import { DeliveriesController } from './deliveries.controller.js';

describe('DeliveriesController', () => {
  it('autoriza por sesión o token y devuelve las entregas asignadas', async () => {
    const allowed = await build(() =>
      Promise.resolve({
        ok: true as const,
        value: { reference: 'ref-1', status: 'APPROVED' as const, amountInCents: 1000 },
      }),
    );

    await expect(
      allowed.listByReference({ headers: { cookie: 'checkout_session=s1' } } as Request, 'ref-1'),
    ).resolves.toEqual([
      {
        id: 'd1',
        reference: 'ref-1',
        status: 'ASIGNADA',
        addressLine: 'Calle 1',
        city: 'Bogotá',
        region: 'Cundinamarca',
        shippingMethod: 'URBAN',
        lines: [{ productId: 'p1', quantity: 1 }],
      },
    ]);

    const forbidden = await build(() =>
      Promise.resolve({ ok: false as const, error: 'FORBIDDEN' as const }),
    );
    await expect(
      forbidden.listByReference({ headers: {} } as Request, 'ref-1', 'ajeno'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const missing = await build(() =>
      Promise.resolve({ ok: false as const, error: 'NOT_FOUND' as const }),
    );
    await expect(
      missing.listByReference({ headers: {} } as Request, 'ausente'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

async function build(read: TrackOrderUseCase['read']): Promise<DeliveriesController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [DeliveriesController],
    providers: [
      {
        provide: CurrentCustomerUseCase,
        useValue: {
          execute: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' as const }),
        },
      },
      { provide: TrackOrderUseCase, useValue: { read } },
      {
        provide: ListDeliveriesByReferenceUseCase,
        useValue: {
          execute: () =>
            Promise.resolve({
              ok: true as const,
              value: [
                {
                  id: 'd1',
                  reference: 'ref-1',
                  status: 'ASIGNADA' as const,
                  addressLine: 'Calle 1',
                  city: 'Bogotá',
                  region: 'Cundinamarca',
                  shippingMethod: 'URBAN',
                  lines: [{ productId: 'p1', quantity: 1 }],
                },
              ],
            }),
        },
      },
    ],
  }).compile();
  return moduleRef.get(DeliveriesController);
}
