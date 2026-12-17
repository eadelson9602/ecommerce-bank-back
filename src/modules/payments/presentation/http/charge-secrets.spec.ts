import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { ChargeCheckoutUseCase } from '../../application/use-cases/charge-checkout.use-case.js';
import { CheckoutPaymentsController } from './checkout-payments.controller.js';

const PAN = '4242424242424242';
const TOKEN = 'tok_prueba_segura';
const CVV = 'cvc_999';

describe('secreto del cobro', () => {
  it('no deja el token, el PAN ni el CVV en el log', async () => {
    const logs = captureLogs();
    const seen: string[] = [];
    const controller = await controllerFor(seen);
    const request = { headers: { cookie: 'checkout_session=s1' } } as Request;

    try {
      await expect(
        controller.pay(request, 'idem-key-1', { cardToken: PAN, acceptanceToken: CVV }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await controller.pay(request, 'idem-key-1', {
        cardToken: TOKEN,
        acceptanceToken: 'acc_test',
      });
      const text = logs.text();
      expect(seen).toEqual([TOKEN]);
      expect(text).not.toContain(PAN);
      expect(text).not.toContain(TOKEN);
      expect(text).not.toContain(CVV);
    } finally {
      logs.restore();
    }
  });
});

function captureLogs(): { text: () => string; restore: () => void } {
  const lines: string[] = [];
  const record = (...args: unknown[]): void => {
    lines.push(
      args.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(' '),
    );
  };
  const methods = ['log', 'error', 'warn', 'debug'] as const;
  const spies = [
    ...methods.map((method) => jest.spyOn(console, method).mockImplementation(record)),
    ...methods.map((method) => jest.spyOn(Logger.prototype, method).mockImplementation(record)),
  ];
  return {
    text: () => lines.join('\n'),
    restore: () => {
      for (const spy of spies) spy.mockRestore();
    },
  };
}

async function controllerFor(seen: string[]): Promise<CheckoutPaymentsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CheckoutPaymentsController],
    providers: [
      {
        provide: ChargeCheckoutUseCase,
        useValue: {
          execute: (input: { cardToken: string }) => {
            seen.push(input.cardToken);
            return Promise.resolve({
              ok: true as const,
              value: {
                reference: 'ref-1',
                status: 'PENDING' as const,
                amountInCents: 1000,
                gatewayTransactionId: null,
                threeDsHtml: null,
              },
            });
          },
        },
      },
    ],
  }).compile();
  return moduleRef.get(CheckoutPaymentsController);
}
