import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { readCardEvent } from '../../domain/event-signature.js';
import { CHARGE_REPOSITORY } from '../../domain/payments.tokens.js';
import type { ChargeRepositoryPort } from '../../domain/ports/charge.repository.port.js';

@Injectable()
export class ReceiveCardEventUseCase {
  constructor(@Inject(CHARGE_REPOSITORY) private readonly charges: ChargeRepositoryPort) {}

  async execute(body: unknown): Promise<Result<{ received: true }, 'INVALID_SIGNATURE'>> {
    const event = readCardEvent(body, process.env.CARD_GATEWAY_EVENTS_SECRET ?? '');
    if (event === 'INVALID') return Result.fail('INVALID_SIGNATURE');
    if (event.event === 'transaction.updated' && event.status !== 'PENDING') {
      await this.charges.settle(event.reference, event.status);
    }
    return Result.ok({ received: true });
  }
}
