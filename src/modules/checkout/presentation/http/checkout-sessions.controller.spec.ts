import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { ChangeCheckoutLineUseCase } from '../../application/use-cases/change-checkout-line.use-case.js';
import { CreateCheckoutSessionUseCase } from '../../application/use-cases/create-checkout-session.use-case.js';
import { GetCheckoutSessionUseCase } from '../../application/use-cases/get-checkout-session.use-case.js';
import { CheckoutSessionsController } from './checkout-sessions.controller.js';

const session = { id: 's1', lines: [], productSubtotalInCents: 0 };

describe('CheckoutSessionsController', () => {
  it('crea la sesión y escribe la cookie HttpOnly', async () => {
    const controller = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
      change: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
    });
    const response = { append: jest.fn() } as unknown as Response;

    await expect(controller.create(response)).resolves.toEqual(session);
    expect(response.append).toHaveBeenCalledWith('Set-Cookie', expect.stringContaining('HttpOnly'));
  });

  it('responde 404 sin cookie y 400 si la cantidad no sirve', async () => {
    const missing = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
      change: () => Promise.resolve({ ok: false as const, error: 'CHECKOUT_NOT_FOUND' as const }),
    });
    const request = { headers: {} } as Request;

    await expect(missing.current(request)).rejects.toBeInstanceOf(NotFoundException);
    await expect(missing.add(request, { productId: 'p', quantity: 1 })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const invalid = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: true as const, value: session }),
      change: () =>
        Promise.resolve({ ok: false as const, error: 'QUANTITY_OUT_OF_RANGE' as const }),
    });
    await expect(
      invalid.add(cookieRequest(), { productId: 'p', quantity: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cambia y quita una línea, y responde 404 si el producto no está', async () => {
    const request = cookieRequest();
    const updated = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: true as const, value: session }),
      change: () => Promise.resolve({ ok: true as const, value: session }),
    });
    await expect(updated.update(request, 'p1', { quantity: 2 })).resolves.toEqual(session);
    await expect(updated.remove(request, 'p1')).resolves.toEqual(session);

    const missing = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: true as const, value: session }),
      change: () => Promise.resolve({ ok: false as const, error: 'PRODUCT_NOT_FOUND' as const }),
    });
    await expect(missing.update(request, 'p1', { quantity: 2 })).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const outOfStock = await controllerWith({
      create: () => Promise.resolve({ ok: true as const, value: session }),
      get: () => Promise.resolve({ ok: true as const, value: session }),
      change: () => Promise.resolve({ ok: false as const, error: 'OUT_OF_STOCK' as const }),
    });
    await expect(outOfStock.add(request, { productId: 'p1', quantity: 5 })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

async function controllerWith(handlers: {
  create: CreateCheckoutSessionUseCase['execute'];
  get: GetCheckoutSessionUseCase['execute'];
  change: ChangeCheckoutLineUseCase['execute'];
}): Promise<CheckoutSessionsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutSessionsController],
    providers: [
      { provide: CreateCheckoutSessionUseCase, useValue: { execute: handlers.create } },
      { provide: GetCheckoutSessionUseCase, useValue: { execute: handlers.get } },
      { provide: ChangeCheckoutLineUseCase, useValue: { execute: handlers.change } },
    ],
  }).compile();
  return moduleRef.get(CheckoutSessionsController);
}

function cookieRequest(): Request {
  return { headers: { cookie: 'checkout_session=s1' } } as Request;
}
