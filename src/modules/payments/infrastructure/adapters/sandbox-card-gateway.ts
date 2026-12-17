import { Injectable } from '@nestjs/common';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import type {
  CardCharge,
  GatewayTransaction,
} from '../../domain/models/gateway-transaction.model.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

@Injectable()
export class SandboxCardGateway implements CardGatewayPort {
  getAcceptanceToken(): Promise<string> {
    return Promise.reject(new CardGatewayNotConfiguredError());
  }

  createCharge(_charge: CardCharge): Promise<GatewayTransaction> {
    return Promise.reject(new CardGatewayNotConfiguredError());
  }

  findTransaction(_id: string): Promise<GatewayTransaction | null> {
    return Promise.reject(new CardGatewayNotConfiguredError());
  }
}
