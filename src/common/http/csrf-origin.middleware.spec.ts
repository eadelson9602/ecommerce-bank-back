import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createCsrfOriginMiddleware } from './csrf-origin.middleware.js';

describe('createCsrfOriginMiddleware', () => {
  const middleware = createCsrfOriginMiddleware(() => ['http://localhost:3000']);

  it('deja pasar lecturas, peticiones sin cookie, webhooks y el mismo host', () => {
    expect(call(middleware, { method: 'GET', path: '/api/products', headers: {} })).toBeUndefined();
    expect(
      call(middleware, { method: 'POST', path: '/api/checkout-sessions', headers: {} }),
    ).toBeUndefined();
    expect(
      call(middleware, {
        method: 'POST',
        path: '/api/webhooks/card-events',
        headers: { cookie: 'checkout_session=s1', origin: 'https://externo.example' },
      }),
    ).toBeUndefined();
    expect(
      call(middleware, {
        method: 'PUT',
        path: '/api/checkout-sessions/current/contact',
        headers: {
          cookie: 'checkout_session=s1',
          host: 'tienda.example',
          origin: 'https://tienda.example',
        },
      }),
    ).toBeUndefined();
    expect(
      call(middleware, {
        method: 'POST',
        path: '/api/checkout-sessions/current/lines',
        headers: {
          cookie: 'checkout_session=s1',
          origin: ['http://localhost:3000'],
        },
      }),
    ).toBeUndefined();
  });

  it('bloquea mutaciones con cookie desde orígenes ajenos o sec-fetch-site cruzado', () => {
    expect(
      call(middleware, {
        method: 'POST',
        path: '/api/checkout-sessions/current/payments',
        headers: {
          cookie: 'checkout_session=s1',
          host: 'tienda.example',
          origin: 'https://atacante.example',
        },
      }),
    ).toBeInstanceOf(ForbiddenException);

    expect(
      call(middleware, {
        method: 'POST',
        path: '/api/checkout-sessions/current/payments',
        headers: {
          cookie: 'checkout_session=s1',
          origin: 'url-invalida',
          host: 'tienda.example',
        },
      }),
    ).toBeInstanceOf(ForbiddenException);

    expect(
      call(middleware, {
        method: 'DELETE',
        path: '/api/checkout-sessions/current/lines/p1',
        headers: {
          cookie: 'checkout_session=s1',
          'sec-fetch-site': 'cross-site',
        },
      }),
    ).toBeInstanceOf(ForbiddenException);
  });
});

function call(
  middleware: ReturnType<typeof createCsrfOriginMiddleware>,
  req: { method: string; path: string; headers: Record<string, string | string[] | undefined> },
): unknown {
  let captured: unknown;
  const next = jest.fn((err?: unknown) => {
    captured = err;
  }) as unknown as NextFunction;
  middleware(req as unknown as Request, {} as Response, next);
  return captured;
}
