import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import { CARD_GATEWAY } from '../../domain/payments.tokens.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

export type PaymentAcceptanceError = 'GATEWAY_NOT_CONFIGURED';

@Injectable()
export class GetPaymentAcceptanceUseCase {
  constructor(
    @Inject(CARD_GATEWAY)
    private readonly gateway: CardGatewayPort,
  ) {}

  async execute(): Promise<Result<string, PaymentAcceptanceError>> {
    try {
      return Result.ok(await this.gateway.getAcceptanceToken());
    } catch (error) {
      if (error instanceof CardGatewayNotConfiguredError) {
        return Result.fail(error.code);
      }
      throw error;
    }
  }
}
