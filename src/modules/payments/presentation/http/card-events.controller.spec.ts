import { describe, expect, it } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { ReceiveCardEventUseCase } from '../../application/use-cases/receive-card-event.use-case.js';
import { CardEventsController } from './card-events.controller.js';

describe('CardEventsController', () => {
  it('acepta el cuerpo crudo y rechaza una firma inválida', async () => {
    const accepted = await controller(() =>
      Promise.resolve({ ok: true as const, value: { received: true as const } }),
    );
    await expect(
      accepted.receive(raw(Buffer.from('{"event":"transaction.updated"}'))),
    ).resolves.toEqual({ received: true });
    await expect(accepted.receive(raw(undefined))).resolves.toEqual({ received: true });
    await expect(accepted.receive(raw(Buffer.from('{')))).resolves.toEqual({ received: true });

    const rejected = await controller(() =>
      Promise.resolve({ ok: false as const, error: 'INVALID_SIGNATURE' as const }),
    );
    await expect(rejected.receive(raw(Buffer.from('{}')))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

function raw(body: Buffer | undefined): Request {
  return { rawBody: body } as Request & { rawBody?: Buffer };
}

async function controller(
  execute: ReceiveCardEventUseCase['execute'],
): Promise<CardEventsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CardEventsController],
    providers: [{ provide: ReceiveCardEventUseCase, useValue: { execute } }],
  }).compile();
  return moduleRef.get(CardEventsController);
}
