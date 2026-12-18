import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
  ReserveCharge,
} from '../../domain/ports/charge.repository.port.js';

const RESERVATION_TTL_MS = 15 * 60 * 1000;

class OutOfStockError extends Error {
  constructor() {
    super('OUT_OF_STOCK');
  }
}

interface InventoryRow {
  productId: string;
  onHand: number;
  reserved: number;
}

interface InventoryQuery {
  where(query: { productId: string }): {
    forNoKeyUpdate(): { first(): Promise<InventoryRow | null> };
    update(data: { reserved: number }): Promise<unknown>;
  };
}

interface CreatedRow {
  id: unknown;
}

interface ReservationRow extends CreatedRow {
  sessionId: string;
  status: string;
}

interface ReservationLineRow {
  productId: string;
  quantity: number;
}

interface PaymentRow extends CreatedRow {
  reference: string;
  sessionId: string;
  amountInCents: number;
  status: CheckoutPayment['status'];
  gatewayTransactionId: string | null;
}

interface RowQuery<T> {
  where(query: Record<string, string>): {
    first(): Promise<T | null>;
    update(data: Record<string, string>): Promise<unknown>;
  };
}

export interface ChargeDatabase {
  transaction<T>(work: (tx: ChargeDatabase) => Promise<T>): Promise<T>;
  orm: {
    public: {
      Inventory: InventoryQuery;
      StockReservation: RowQuery<ReservationRow> & {
        create(data: { sessionId: string; status: string; expiresAt: Date }): Promise<CreatedRow>;
      };
      StockReservationLine: {
        create(data: {
          reservationId: string;
          productId: string;
          quantity: number;
        }): Promise<unknown>;
        where(query: { reservationId: string }): { all(): Promise<ReservationLineRow[]> };
      };
      Payment: RowQuery<PaymentRow> & {
        create(data: {
          reference: string;
          idempotencyKey: string;
          sessionId: string;
          amountInCents: number;
          currency: string;
          status: string;
          customerEmail: string;
        }): Promise<CreatedRow>;
      };
    };
  };
}

@Injectable()
export class PrismaChargeRepository implements ChargeRepositoryPort {
  private readonly client: ChargeDatabase;

  constructor(@Optional() @Inject('CHARGE_DATABASE') client?: ChargeDatabase) {
    this.client = client ?? (db as unknown as ChargeDatabase);
  }

  findByIdempotencyKey(key: string): Promise<CheckoutPayment | null> {
    this.ready();
    return this.findPayment({ idempotencyKey: key });
  }

  findByReference(reference: string, sessionId: string): Promise<CheckoutPayment | null> {
    this.ready();
    return this.findPayment({ reference, sessionId });
  }

  async reserve(
    input: ReserveCharge,
  ): Promise<CheckoutPayment | 'OUT_OF_STOCK' | 'CHECKOUT_NOT_FOUND'> {
    this.ready();
    try {
      return await this.client.transaction((tx) => this.hold(tx, input));
    } catch (error) {
      if (error instanceof OutOfStockError) return 'OUT_OF_STOCK';
      throw error;
    }
  }

  async attach(reference: string, gatewayTransactionId: string): Promise<void> {
    this.ready();
    await this.client.orm.public.Payment.where({ reference }).update({ gatewayTransactionId });
  }

  async release(reference: string): Promise<void> {
    this.ready();
    const payment = await this.client.orm.public.Payment.where({ reference }).first();
    if (!payment) return;
    await this.client.transaction((tx) => this.free(tx, payment));
  }

  private async hold(tx: ChargeDatabase, input: ReserveCharge): Promise<CheckoutPayment> {
    const lines = [...input.lines].sort((left, right) =>
      left.productId.localeCompare(right.productId),
    );
    for (const line of lines) await this.lockLine(tx, line);
    const reservation = await tx.orm.public.StockReservation.create({
      sessionId: input.sessionId,
      status: 'HELD',
      expiresAt: new Date(Date.now() + RESERVATION_TTL_MS),
    });
    for (const line of lines) {
      await tx.orm.public.StockReservationLine.create({
        reservationId: String(reservation.id),
        productId: line.productId,
        quantity: line.quantity,
      });
    }
    await tx.orm.public.Payment.create({
      reference: input.reference,
      idempotencyKey: input.idempotencyKey,
      sessionId: input.sessionId,
      amountInCents: input.amountInCents,
      currency: 'COP',
      status: 'PENDING',
      customerEmail: input.customerEmail,
    });
    return this.pending(input);
  }

  private async lockLine(
    tx: ChargeDatabase,
    line: { productId: string; quantity: number },
  ): Promise<void> {
    const row = await tx.orm.public.Inventory.where({ productId: line.productId })
      .forNoKeyUpdate()
      .first();
    if (!row || row.onHand - row.reserved < line.quantity) throw new OutOfStockError();
    await tx.orm.public.Inventory.where({ productId: line.productId }).update({
      reserved: row.reserved + line.quantity,
    });
  }

  private async free(tx: ChargeDatabase, payment: PaymentRow): Promise<void> {
    const reservation = await tx.orm.public.StockReservation.where({
      sessionId: payment.sessionId,
      status: 'HELD',
    }).first();
    if (!reservation) return;
    const lines = await tx.orm.public.StockReservationLine.where({
      reservationId: String(reservation.id),
    }).all();
    const ordered = [...lines].sort((left, right) => left.productId.localeCompare(right.productId));
    for (const line of ordered) await this.unlock(tx, line);
    await tx.orm.public.StockReservation.where({ id: String(reservation.id) }).update({
      status: 'RELEASED',
    });
    await tx.orm.public.Payment.where({ id: String(payment.id) }).update({ status: 'ERROR' });
  }

  private async unlock(tx: ChargeDatabase, line: ReservationLineRow): Promise<void> {
    const row = await tx.orm.public.Inventory.where({ productId: line.productId })
      .forNoKeyUpdate()
      .first();
    if (!row) return;
    await tx.orm.public.Inventory.where({ productId: line.productId }).update({
      reserved: Math.max(0, row.reserved - line.quantity),
    });
  }

  private async findPayment(query: Record<string, string>): Promise<CheckoutPayment | null> {
    const row = await this.client.orm.public.Payment.where(query).first();
    if (!row) return null;
    return {
      reference: row.reference,
      status: row.status,
      amountInCents: row.amountInCents,
      gatewayTransactionId: row.gatewayTransactionId,
    };
  }

  private pending(input: ReserveCharge): CheckoutPayment {
    return {
      reference: input.reference,
      status: 'PENDING',
      amountInCents: input.amountInCents,
      gatewayTransactionId: null,
    };
  }

  private ready(): void {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  }
}
