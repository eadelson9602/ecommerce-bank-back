import { describe, expect, it } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { GetCheckoutSessionUseCase } from '../../application/use-cases/get-checkout-session.use-case.js';
import { CustomersController } from './customers.controller.js';

describe('CustomersController', () => {
  it('devuelve el cliente asociado a la sesión actual o 404 si aún no hay contacto', async () => {
    const found = await build(() =>
      Promise.resolve({
        ok: true as const,
        value: {
          id: 's1',
          lines: [],
          productSubtotalInCents: 0,
          guestEmail: 'ada@example.com',
          addressLine: 'Calle 1',
          city: 'Bogotá',
          region: 'Cundinamarca',
          customerId: 'c1',
          shippingMethod: null,
        },
      }),
    );

    await expect(
      found.current({ headers: { cookie: 'checkout_session=s1' } } as Request),
    ).resolves.toEqual({
      id: 'c1',
      email: 'ada@example.com',
      addressLine: 'Calle 1',
      city: 'Bogotá',
      region: 'Cundinamarca',
    });

    const empty = await build(() =>
      Promise.resolve({
        ok: true as const,
        value: {
          id: 's1',
          lines: [],
          productSubtotalInCents: 0,
          guestEmail: null,
          addressLine: null,
          city: null,
          region: null,
          customerId: null,
          shippingMethod: null,
        },
      }),
    );
    await expect(empty.current({ headers: {} } as Request)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

async function build(execute: GetCheckoutSessionUseCase['execute']): Promise<CustomersController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CustomersController],
    providers: [{ provide: GetCheckoutSessionUseCase, useValue: { execute } }],
  }).compile();
  return moduleRef.get(CustomersController);
}
