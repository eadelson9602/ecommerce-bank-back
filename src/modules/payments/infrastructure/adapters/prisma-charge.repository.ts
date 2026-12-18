import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
  ReserveCharge,
  SessionPayment,
  TrackedPayment,
} from '../../domain/ports/charge.repository.port.js';
import { newTrackingToken } from '../../domain/tracking-token.js';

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
    update(data: { onHand?: number; reserved: number }): Promise<unknown>;
  };
}

interface CreatedRow {
  id: unknown;
}

interface ReservationRow extends CreatedRow {
  sessionId: string;
  status: string;
  expiresAt?: Date | string;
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
  trackingTokenHash: string | null;
}

interface PaymentQuery {
  first(): Promise<PaymentRow | null>;
  all(): Promise<PaymentRow[]>;
  update(data: Record<string, string>): Promise<unknown>;
  forNoKeyUpdate(): { first(): Promise<PaymentRow | null> };
}

interface RowQuery<T> {
  where(query: Record<string, string>): {
    first(): Promise<T | null>;
    all?(): Promise<T[]>;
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
      Payment: {
        create(data: {
          reference: string;
          idempotencyKey: string;
          sessionId: string;
          amountInCents: number;
          currency: string;
          status: string;
          customerEmail: string;
          trackingTokenHash: string;
        }): Promise<CreatedRow>;
        where(query: Record<string, string>): PaymentQuery;
      };
      Delivery: {
        create(data: { paymentId: string; reference: string; status: string }): Promise<CreatedRow>;
      };
      DeliveryLine: {
        create(data: { deliveryId: string; productId: string; quantity: number }): Promise<unknown>;
      };
      CheckoutSession: {
        where(query: { customerId: string }): { all(): Promise<{ id: string }[]> };
      };
      CheckoutLine: {
        where(query: { sessionId: string }): { delete(): Promise<unknown> };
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

  async findLatestBySession(sessionId: string): Promise<SessionPayment | null> {
    this.ready();
    const rows = await this.client.orm.public.Payment.where({ sessionId }).all();
    const latest = [...rows].sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
    if (!latest) return null;
    const productId = await this.firstReservedProduct(sessionId);
    return { ...this.toPayment(latest), productId };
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

  async settle(
    reference: string,
    status: CheckoutPayment['status'],
  ): Promise<CheckoutPayment | 'NOT_FOUND'> {
    this.ready();
    await this.client.transaction((tx) => this.close(tx, reference, status));
    const payment = await this.findPayment({ reference });
    return payment ?? 'NOT_FOUND';
  }

  async listPending(): Promise<CheckoutPayment[]> {
    this.ready();
    const rows = await this.client.orm.public.Payment.where({ status: 'PENDING' }).all();
    return rows.map((row) => this.toPayment(row));
  }

  async listForCustomer(customerId: string): Promise<CheckoutPayment[]> {
    this.ready();
    const sessions = await this.client.orm.public.CheckoutSession.where({ customerId }).all();
    const found: CheckoutPayment[] = [];
    for (const session of sessions) {
      const rows = await this.client.orm.public.Payment.where({ sessionId: session.id }).all();
      found.push(...rows.map((row) => this.toPayment(row)));
    }
    return found;
  }

  async findTracked(reference: string): Promise<TrackedPayment | null> {
    this.ready();
    const row = await this.client.orm.public.Payment.where({ reference }).first();
    if (!row) return null;
    return {
      ...this.toPayment(row),
      sessionId: row.sessionId,
      trackingTokenHash: row.trackingTokenHash,
    };
  }

  async release(reference: string): Promise<void> {
    this.ready();
    const payment = await this.client.orm.public.Payment.where({ reference }).first();
    if (!payment) return;
    await this.client.transaction((tx) => this.free(tx, payment));
  }

  async releaseExpired(now = new Date()): Promise<number> {
    if (!process.env.DATABASE_URL) return 0;
    const query = this.client.orm.public.StockReservation.where({ status: 'HELD' });
    const held = query.all ? await query.all() : [];
    let released = 0;
    for (const row of held) {
      if (!row.expiresAt || new Date(row.expiresAt).getTime() > now.getTime()) continue;
      await this.client.transaction((tx) => this.freeExpired(tx, row));
      released += 1;
    }
    return released;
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
    const tracking = newTrackingToken();
    await tx.orm.public.Payment.create({
      reference: input.reference,
      idempotencyKey: input.idempotencyKey,
      sessionId: input.sessionId,
      amountInCents: input.amountInCents,
      currency: 'COP',
      status: 'PENDING',
      customerEmail: input.customerEmail,
      trackingTokenHash: tracking.hash,
    });
    return this.pending(input, tracking.raw);
  }

  private async close(
    tx: ChargeDatabase,
    reference: string,
    status: CheckoutPayment['status'],
  ): Promise<void> {
    const payment = await tx.orm.public.Payment.where({ reference }).forNoKeyUpdate().first();
    if (!payment || payment.status !== 'PENDING' || status === 'PENDING') return;
    const reservation = await tx.orm.public.StockReservation.where({
      sessionId: payment.sessionId,
      status: 'HELD',
    }).first();
    if (!reservation) {
      await tx.orm.public.Payment.where({ id: String(payment.id) }).update({ status });
      return;
    }
    const lines = await tx.orm.public.StockReservationLine.where({
      reservationId: String(reservation.id),
    }).all();
    const ordered = [...lines].sort((left, right) => left.productId.localeCompare(right.productId));
    for (const line of ordered) await this.applyLine(tx, line, status === 'APPROVED');
    await tx.orm.public.StockReservation.where({ id: String(reservation.id) }).update({
      status: status === 'APPROVED' ? 'CAPTURED' : 'RELEASED',
    });
    if (status === 'APPROVED') {
      await this.deliver(tx, payment, ordered);
      await this.emptyCart(tx, String(payment.sessionId));
    }
    await tx.orm.public.Payment.where({ id: String(payment.id) }).update({ status });
  }

  private emptyCart(tx: ChargeDatabase, sessionId: string): Promise<unknown> {
    return tx.orm.public.CheckoutLine.where({ sessionId }).delete();
  }

  private async applyLine(
    tx: ChargeDatabase,
    line: ReservationLineRow,
    approved: boolean,
  ): Promise<void> {
    const row = await tx.orm.public.Inventory.where({ productId: line.productId })
      .forNoKeyUpdate()
      .first();
    if (!row) return;
    await tx.orm.public.Inventory.where({ productId: line.productId }).update({
      onHand: approved ? row.onHand - line.quantity : row.onHand,
      reserved: Math.max(0, row.reserved - line.quantity),
    });
  }

  private async deliver(
    tx: ChargeDatabase,
    payment: PaymentRow,
    lines: ReservationLineRow[],
  ): Promise<void> {
    const delivery = await tx.orm.public.Delivery.create({
      paymentId: String(payment.id),
      reference: payment.reference,
      status: 'ASIGNADA',
    });
    for (const line of lines) {
      await tx.orm.public.DeliveryLine.create({
        deliveryId: String(delivery.id),
        productId: line.productId,
        quantity: line.quantity,
      });
    }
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

  private async freeExpired(tx: ChargeDatabase, reservation: ReservationRow): Promise<void> {
    const lines = await tx.orm.public.StockReservationLine.where({
      reservationId: String(reservation.id),
    }).all();
    const ordered = [...lines].sort((left, right) => left.productId.localeCompare(right.productId));
    for (const line of ordered) await this.unlock(tx, line);
    await tx.orm.public.StockReservation.where({ id: String(reservation.id) }).update({
      status: 'RELEASED',
    });
    const pending = await tx.orm.public.Payment.where({
      sessionId: reservation.sessionId,
      status: 'PENDING',
    }).first();
    if (pending) {
      await tx.orm.public.Payment.where({ id: String(pending.id) }).update({ status: 'ERROR' });
    }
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
    return row ? this.toPayment(row) : null;
  }

  private async firstReservedProduct(sessionId: string): Promise<string | null> {
    const query = this.client.orm.public.StockReservation.where({ sessionId });
    const rows = query.all ? await query.all() : [];
    const latest = [...rows].sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
    const target = latest ?? (await query.first());
    if (!target) return null;
    const lines = await this.client.orm.public.StockReservationLine.where({
      reservationId: String(target.id),
    }).all();
    return lines[0]?.productId ? String(lines[0].productId) : null;
  }

  private toPayment(row: PaymentRow): CheckoutPayment {
    return {
      reference: row.reference,
      status: row.status,
      amountInCents: row.amountInCents,
      gatewayTransactionId: row.gatewayTransactionId,
    };
  }

  private pending(input: ReserveCharge, trackingToken: string): CheckoutPayment {
    return {
      reference: input.reference,
      status: 'PENDING',
      amountInCents: input.amountInCents,
      gatewayTransactionId: null,
      trackingToken,
    };
  }

  private ready(): void {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  }
}
