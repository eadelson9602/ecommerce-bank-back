import { describe, expect, it } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { QuoteCheckoutUseCase } from '../../application/use-cases/quote-checkout.use-case.js';
import { CheckoutDeliveryController } from './checkout-delivery.controller.js';

const quote = {
  productSubtotalInCents: 1_850_000,
  baseFeeInCents: 290_000,
  shippingInCents: 990_000,
  totalInCents: 3_130_000,
  shippingMethod: 'URBAN' as const,
};
const delivery = {
  shippingMethod: 'URBAN' as const,
  addressLine: 'Calle 1',
  city: 'Medellín',
  region: 'Antioquia',
};

describe('CheckoutDeliveryController', () => {
  it('guarda el envío y calcula el total', async () => {
    const controller = await controllerWith(() =>
      Promise.resolve({ ok: true as const, value: quote }),
    );
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;

    await expect(controller.save(request, delivery)).resolves.toEqual(quote);
    await expect(controller.quote(request)).resolves.toEqual(quote);
  });

  it('pide la modalidad y niega una sesión ajena', async () => {
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;
    const shipping = await controllerWith(() =>
      Promise.resolve({ ok: false as const, error: 'SHIPPING_REQUIRED' as const }),
    );
    await expect(shipping.quote(request)).rejects.toBeInstanceOf(BadRequestException);

    const invalid = await controllerWith(() =>
      Promise.resolve({ ok: false as const, error: 'DELIVERY_INVALID' as const }),
    );
    await expect(invalid.save(request, delivery)).rejects.toBeInstanceOf(BadRequestException);

    const missing = await controllerWith(() =>
      Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
    );
    await expect(missing.quote({ headers: {} } as Request)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

async function controllerWith(
  execute: QuoteCheckoutUseCase['execute'],
): Promise<CheckoutDeliveryController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutDeliveryController],
    providers: [
      {
        provide: QuoteCheckoutUseCase,
        useValue: { execute, save: execute },
      },
    ],
  }).compile();
  return moduleRef.get(CheckoutDeliveryController);
}
