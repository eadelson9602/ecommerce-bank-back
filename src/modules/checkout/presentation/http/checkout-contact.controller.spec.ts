import { describe, expect, it } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import { LinkCheckoutCustomerUseCase } from '../../application/use-cases/link-checkout-customer.use-case.js';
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
  it('guarda el invitado y liga la cuenta', async () => {
    const saved = await controller({
      contact: () => Promise.resolve({ ok: true as const, value: session }),
      link: () => Promise.resolve({ ok: true as const, value: session }),
      current: () =>
        Promise.resolve({ ok: true as const, value: { id: 'c1', email: 'ada@example.com' } }),
    });
    const request = cookieRequest();

    await expect(saved.contact(request, contact)).resolves.toEqual(session);
    await expect(saved.account(request)).resolves.toEqual(session);
  });

  it('traduce correo repetido, datos vacíos y sesión ausente', async () => {
    const request = cookieRequest();
    const repeated = await controller({
      contact: () => Promise.resolve({ ok: false as const, error: 'EMAIL_ALREADY_REGISTERED' }),
    });
    await expect(repeated.contact(request, contact)).rejects.toBeInstanceOf(ConflictException);

    const invalid = await controller({
      contact: () => Promise.resolve({ ok: false as const, error: 'CONTACT_INVALID' }),
      link: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' }),
      current: () =>
        Promise.resolve({ ok: true as const, value: { id: 'c1', email: 'ada@example.com' } }),
    });
    await expect(invalid.contact(request, contact)).rejects.toBeInstanceOf(BadRequestException);
    await expect(invalid.account(request)).rejects.toBeInstanceOf(UnauthorizedException);

    const missing = await controller({
      contact: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' }),
      current: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' }),
    });
    await expect(missing.contact({ headers: {} } as Request, contact)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(missing.account({ headers: {} } as Request)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

function cookieRequest(): Request {
  return {
    headers: { cookie: 'checkout_session=s1; customer_session=token' },
  } as Request;
}

async function controller(handlers: {
  contact?: SaveCheckoutContactUseCase['execute'];
  link?: LinkCheckoutCustomerUseCase['execute'];
  current?: CurrentCustomerUseCase['execute'];
}): Promise<CheckoutContactController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutContactController],
    providers: [
      {
        provide: SaveCheckoutContactUseCase,
        useValue: {
          execute:
            handlers.contact ??
            (() => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const })),
        },
      },
      {
        provide: LinkCheckoutCustomerUseCase,
        useValue: {
          execute:
            handlers.link ??
            (() => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const })),
        },
      },
      {
        provide: CurrentCustomerUseCase,
        useValue: {
          execute:
            handlers.current ??
            (() => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' as const })),
        },
      },
    ],
  }).compile();
  return moduleRef.get(CheckoutContactController);
}
