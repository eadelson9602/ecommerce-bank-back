import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import { CARD_GATEWAY } from '../../domain/payments.tokens.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

export type PaymentAcceptance = {
  acceptanceToken: string;
  publicKey: string;
  tokenizeUrl: string;
};

export type PaymentAcceptanceError = 'GATEWAY_NOT_CONFIGURED';

@Injectable()
export class GetPaymentAcceptanceUseCase {
  constructor(
    @Inject(CARD_GATEWAY)
    private readonly gateway: CardGatewayPort,
  ) {}

  async execute(): Promise<Result<PaymentAcceptance, PaymentAcceptanceError>> {
    try {
      const acceptanceToken = await this.gateway.getAcceptanceToken();
      const publicKey = process.env.CARD_GATEWAY_PUBLIC_KEY ?? '';
      const base = (process.env.CARD_GATEWAY_BASE_URL ?? '').replace(/\/$/, '');
      if (!acceptanceToken || !publicKey || !base) return Result.fail('GATEWAY_NOT_CONFIGURED');
      return Result.ok({
        acceptanceToken,
        publicKey,
        tokenizeUrl: `${base}/v1/tokens/cards`,
      });
    } catch (error) {
      if (error instanceof CardGatewayNotConfiguredError) {
        return Result.fail(error.code);
      }
      throw error;
    }
  }
}
