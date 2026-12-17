import type { CardCharge, GatewayTransaction } from '../models/gateway-transaction.model.js';

export interface CardGatewayPort {
  getAcceptanceToken(): Promise<string>;
  createCharge(charge: CardCharge): Promise<GatewayTransaction>;
  findTransaction(id: string): Promise<GatewayTransaction | null>;
}
