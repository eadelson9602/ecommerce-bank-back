import { describe, expect, it } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { SaveCheckoutContactUseCase } from '../../application/use-cases/save-checkout-contact.use-case.js';
import { CheckoutContactController } from './checkout-contact.controller.js';

const session = { id: 's1' };
const contact = {
  email: 'ada@example.com',
  addressLine: 'Calle 1',
  city: 'Medellín',
  region: 'Antioquia',
};

describe('CheckoutContactController', () => {
  it('guarda el correo y la dirección de la compra', async () => {
    const controller = await build({
      execute: () => Promise.resolve({ ok: true as const, value: session }),
    });

    await expect(controller.contact(cookieRequest(), contact)).resolves.toEqual(session);
  });

  it('traduce dirección incompleta y sesión ausente', async () => {
    const invalid = await build({
      execute: () => Promise.resolve({ ok: false as const, error: 'CONTACT_INVALID' }),
    });
    await expect(invalid.contact(cookieRequest(), contact)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const missing = await build({
      execute: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' }),
    });
    await expect(missing.contact({ headers: {} } as Request, contact)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

function cookieRequest(): Request {
  return { headers: { cookie: 'checkout_session=s1' } } as Request;
}

async function build(save: {
  execute: SaveCheckoutContactUseCase['execute'];
}): Promise<CheckoutContactController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutContactController],
    providers: [{ provide: SaveCheckoutContactUseCase, useValue: save }],
  }).compile();
  return moduleRef.get(CheckoutContactController);
}
