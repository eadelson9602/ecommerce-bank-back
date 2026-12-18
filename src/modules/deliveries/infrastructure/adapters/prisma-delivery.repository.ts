import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import type { Delivery, DeliveryStatus } from '../../domain/models/delivery.model.js';
import type { DeliveryRepositoryPort } from '../../domain/ports/delivery.repository.port.js';

interface DeliveryRow {
  id: unknown;
  paymentId: unknown;
  reference: string;
  status: DeliveryStatus;
}

interface DeliveryLineRow {
  productId: unknown;
  quantity: number;
}

interface PaymentSessionRow {
  sessionId: unknown;
}

interface SessionAddressRow {
  addressLine: string | null;
  city: string | null;
  region: string | null;
  shippingMethod: string | null;
}

export interface DeliveryDatabase {
  orm: {
    public: {
      Delivery: {
        where(query: { reference: string }): { all(): Promise<DeliveryRow[]> };
      };
      DeliveryLine: {
        where(query: { deliveryId: string }): { all(): Promise<DeliveryLineRow[]> };
      };
      Payment: {
        where(query: { id: string }): { first(): Promise<PaymentSessionRow | null> };
      };
      CheckoutSession: {
        where(query: { id: string }): { first(): Promise<SessionAddressRow | null> };
      };
    };
  };
}

@Injectable()
export class PrismaDeliveryRepository implements DeliveryRepositoryPort {
  private readonly client: DeliveryDatabase;

  constructor(@Optional() @Inject('DELIVERY_DATABASE') client?: DeliveryDatabase) {
    this.client = client ?? db;
  }

  async listByReference(reference: string): Promise<readonly Delivery[]> {
    if (!process.env.DATABASE_URL) return [];
    const rows = await this.client.orm.public.Delivery.where({ reference }).all();
    const deliveries: Delivery[] = [];
    for (const row of rows) {
      deliveries.push(await this.hydrate(row));
    }
    return deliveries;
  }

  private async hydrate(row: DeliveryRow): Promise<Delivery> {
    const lines = await this.client.orm.public.DeliveryLine.where({
      deliveryId: String(row.id),
    }).all();
    const payment = await this.client.orm.public.Payment.where({
      id: String(row.paymentId),
    }).first();
    const session = payment
      ? await this.client.orm.public.CheckoutSession.where({
          id: String(payment.sessionId),
        }).first()
      : null;
    return {
      id: String(row.id),
      reference: row.reference,
      status: row.status,
      addressLine: session?.addressLine ?? null,
      city: session?.city ?? null,
      region: session?.region ?? null,
      shippingMethod: session?.shippingMethod ?? null,
      lines: lines.map((line) => ({
        productId: String(line.productId),
        quantity: line.quantity,
      })),
    };
  }
}
