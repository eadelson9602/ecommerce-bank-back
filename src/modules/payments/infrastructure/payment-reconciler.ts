import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CARD_GATEWAY, CHARGE_REPOSITORY } from '../domain/payments.tokens.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
} from '../domain/ports/charge.repository.port.js';
import type { CardGatewayPort } from '../domain/ports/card-gateway.port.js';

const MINUTE_MS = 60_000;

@Injectable()
export class PaymentReconciler implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    @Inject(CHARGE_REPOSITORY) private readonly charges: ChargeRepositoryPort,
    @Inject(CARD_GATEWAY) private readonly gateway: CardGatewayPort,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      void this.tick();
    }, MINUTE_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
  }

  async tick(): Promise<void> {
    await this.charges.releaseExpired?.(new Date());
    if (!this.gateway.isConfigured()) return;
    const pending = await this.charges.listPending();
    for (const payment of pending) await this.refresh(payment);
  }

  private async refresh(payment: CheckoutPayment): Promise<void> {
    if (!payment.gatewayTransactionId) return;
    const fresh = await this.gateway.findTransaction(payment.gatewayTransactionId);
    if (!fresh || fresh.status === 'PENDING') return;
    await this.charges.settle(payment.reference, fresh.status);
  }
}
