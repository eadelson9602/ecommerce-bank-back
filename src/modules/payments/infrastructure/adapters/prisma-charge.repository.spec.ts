import { afterEach, describe, expect, it } from '@jest/globals';
import type { ReserveCharge } from '../../domain/ports/charge.repository.port.js';
import { PrismaChargeRepository, type ChargeDatabase } from './prisma-charge.repository.js';

describe('PrismaChargeRepository', () => {
  const previous = process.env.DATABASE_URL;
  afterEach(() => {
    process.env.DATABASE_URL = previous;
  });

  it('bloquea en orden de producto y no crea el pago si falta stock', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    const repository = new PrismaChargeRepository(database);

    await expect(repository.reserve(charge(['b', 'a']))).resolves.toBe('OUT_OF_STOCK');

    expect(database.locks).toEqual(['a']);
    expect(database.inventory.map((row) => row.reserved)).toEqual([0, 1]);
    expect(database.payments).toHaveLength(0);
  });

  it('reserva, recuerda la clave y libera el stock si se anula', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    database.inventory[1] = { productId: 'a', onHand: 2, reserved: 0 };
    const repository = new PrismaChargeRepository(database);
    const reserved = await repository.reserve(charge(['b', 'a']));

    expect(database.locks).toEqual(['a', 'b']);
    expect(reserved).toMatchObject({ status: 'PENDING', amountInCents: 1000 });
    await expect(repository.findByIdempotencyKey('key-1')).resolves.toMatchObject({
      reference: 'ref-1',
    });
    await expect(repository.findByReference('ref-1', 'other')).resolves.toBeNull();
    await repository.release('ref-1');

    expect(database.inventory.map((row) => row.reserved)).toEqual([0, 0]);
    expect(database.reservations[0]?.status).toBe('RELEASED');
    expect(database.payments[0]?.status).toBe('ERROR');
    await repository.attach('ref-1', 'gw-9');
    expect(database.payments[0]?.gatewayTransactionId).toBe('gw-9');
    await expect(repository.release('missing')).resolves.toBeUndefined();
    const closed = await repository.settle('ref-1', 'APPROVED');
    expect(closed).toMatchObject({ status: 'ERROR' });
  });

  it('captura el stock una sola vez y deja la entrega asignada', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    database.inventory[1] = { productId: 'a', onHand: 3, reserved: 0 };
    const repository = new PrismaChargeRepository(database);
    const reserved = await repository.reserve(charge(['a']));
    expect(reserved).toMatchObject({ status: 'PENDING' });
    expect(typeof reserved === 'string' ? '' : reserved.trackingToken).toEqual(expect.any(String));

    await expect(repository.settle('ref-1', 'APPROVED')).resolves.toMatchObject({
      status: 'APPROVED',
    });
    await expect(repository.settle('ref-1', 'APPROVED')).resolves.toMatchObject({
      status: 'APPROVED',
    });

    expect(database.inventory[1]).toMatchObject({ onHand: 2, reserved: 0 });
    expect(database.reservations[0]?.status).toBe('CAPTURED');
    expect(database.deliveries).toEqual([
      { id: expect.any(String), reference: 'ref-1', status: 'ASIGNADA' },
    ]);
    expect(database.checkoutLines).toEqual([]);
    await expect(repository.settle('missing', 'DECLINED')).resolves.toBe('NOT_FOUND');
  });

  it('propaga un fallo de base que no es falta de stock', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    database.transaction = () => Promise.reject(new Error('db'));
    const repository = new PrismaChargeRepository(database);

    await expect(repository.reserve(charge(['a']))).rejects.toThrow('db');
  });

  it('lista por cliente y cierra aunque la reserva ya no esté', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    database.inventory[1] = { productId: 'a', onHand: 2, reserved: 0 };
    database.checkoutSessions.push({ id: 'session-1', customerId: 'ada' });
    const repository = new PrismaChargeRepository(database);

    await repository.reserve(charge(['a']));
    await expect(repository.listPending()).resolves.toHaveLength(1);
    await expect(repository.findLatestBySession('session-1')).resolves.toMatchObject({
      reference: 'ref-1',
      productId: 'a',
    });
    await expect(repository.findLatestBySession('otra')).resolves.toBeNull();
    await expect(repository.listForCustomer('ada')).resolves.toHaveLength(1);
    await expect(repository.findTracked('ref-1')).resolves.toMatchObject({
      sessionId: 'session-1',
    });
    await expect(repository.findTracked('missing')).resolves.toBeNull();
    database.reservations.splice(0, database.reservations.length);
    await expect(repository.settle('ref-1', 'DECLINED')).resolves.toMatchObject({
      status: 'DECLINED',
    });
  });
});

describe('PrismaChargeRepository.releaseExpired', () => {
  const previous = process.env.DATABASE_URL;
  afterEach(() => {
    process.env.DATABASE_URL = previous;
  });

  it('libera reservas vencidas y marca en ERROR los cobros pendientes abandonados', async () => {
    process.env.DATABASE_URL =
      previous ?? 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const database = memoryDatabase();
    database.inventory[1] = { productId: 'a', onHand: 2, reserved: 0 };
    const repository = new PrismaChargeRepository(database);

    await repository.reserve(charge(['a']));
    expect(await repository.releaseExpired(new Date())).toBe(0);
    expect(await repository.releaseExpired(new Date(Date.now() + 20 * 60 * 1000))).toBe(1);
    expect(database.inventory[1]).toMatchObject({ onHand: 2, reserved: 0 });
    expect(database.reservations[0]?.status).toBe('RELEASED');
    expect(database.payments[0]?.status).toBe('ERROR');
  });
});

function charge(productIds: string[]): ReserveCharge {
  return {
    sessionId: 'session-1',
    idempotencyKey: 'key-1',
    reference: 'ref-1',
    amountInCents: 1000,
    customerEmail: 'ada@example.com',
    lines: productIds.map((productId) => ({ productId, quantity: 1 })),
  };
}

function memoryDatabase(): ChargeDatabase & {
  locks: string[];
  inventory: { productId: string; onHand: number; reserved: number }[];
  payments: { status: string; gatewayTransactionId: string | null }[];
  reservations: { status: string }[];
  deliveries: { reference: string; status: string }[];
  checkoutSessions: { id: string; customerId: string }[];
  checkoutLines: { sessionId: string; productId: string }[];
} {
  const inventory = [
    { productId: 'b', onHand: 4, reserved: 0 },
    { productId: 'a', onHand: 1, reserved: 1 },
  ];
  const reservations: { id: string; sessionId: string; status: string }[] = [];
  const lines: { reservationId: string; productId: string; quantity: number }[] = [];
  const payments: {
    id: string;
    reference: string;
    idempotencyKey: string;
    sessionId: string;
    amountInCents: number;
    status: 'PENDING' | 'ERROR';
    gatewayTransactionId: string | null;
  }[] = [];
  const locks: string[] = [];
  const deliveries: { id: string; reference: string; status: string }[] = [];
  const checkoutSessions: { id: string; customerId: string }[] = [];
  const checkoutLines: { sessionId: string; productId: string }[] = [
    { sessionId: 'session-1', productId: 'a' },
    { sessionId: 'session-1', productId: 'b' },
  ];
  const sequence = { value: 0 };
  const database = {
    locks,
    inventory,
    payments,
    reservations,
    deliveries,
    checkoutSessions,
    checkoutLines,
    transaction: <T>(work: (tx: ChargeDatabase) => Promise<T>) =>
      rollback(work, database, { inventory, reservations, lines, payments, checkoutLines }),
    orm: {
      public: {
        Inventory: inventoryTable(inventory, locks),
        StockReservation: reservationTable(reservations, sequence),
        StockReservationLine: reservationLines(lines),
        Payment: paymentTable(payments, sequence),
        Delivery: {
          create: (data: { paymentId: string; reference: string; status: string }) => {
            const row = {
              id: `d-${(sequence.value += 1)}`,
              reference: data.reference,
              status: data.status,
            };
            deliveries.push(row);
            return Promise.resolve(row);
          },
        },
        DeliveryLine: { create: () => Promise.resolve() },
        CheckoutSession: {
          where: (query: { customerId?: string }) => ({
            all: () =>
              Promise.resolve(
                checkoutSessions.filter(
                  (row) => !query.customerId || row.customerId === query.customerId,
                ),
              ),
          }),
        },
        CheckoutLine: {
          where: (query: { sessionId: string }) => ({
            delete: () => {
              for (let index = checkoutLines.length - 1; index >= 0; index -= 1) {
                if (checkoutLines[index]?.sessionId === query.sessionId) {
                  checkoutLines.splice(index, 1);
                }
              }
              return Promise.resolve();
            },
          }),
        },
      },
    },
  };
  return database;
}

function rollback<T>(
  work: (tx: ChargeDatabase) => Promise<T>,
  database: ChargeDatabase,
  state: {
    inventory: { productId: string; onHand: number; reserved: number }[];
    reservations: { id: string; sessionId: string; status: string }[];
    lines: { reservationId: string; productId: string; quantity: number }[];
    payments: { status: string }[];
    checkoutLines: { sessionId: string; productId: string }[];
  },
): Promise<T> {
  const snapshot = JSON.stringify(state);
  return work(database).catch((error: unknown) => {
    const restored = JSON.parse(snapshot) as typeof state;
    state.inventory.splice(0, state.inventory.length, ...restored.inventory);
    state.reservations.splice(0, state.reservations.length, ...restored.reservations);
    state.lines.splice(0, state.lines.length, ...restored.lines);
    state.payments.splice(0, state.payments.length, ...restored.payments);
    state.checkoutLines.splice(0, state.checkoutLines.length, ...restored.checkoutLines);
    throw error;
  });
}

function inventoryTable(
  inventory: { productId: string; onHand: number; reserved: number }[],
  locks: string[],
): ChargeDatabase['orm']['public']['Inventory'] {
  return {
    where(query) {
      return {
        forNoKeyUpdate: () => ({
          first: () => {
            locks.push(query.productId);
            return Promise.resolve(
              inventory.find((row) => row.productId === query.productId) ?? null,
            );
          },
        }),
        update: (data) => {
          const row = inventory.find((item) => item.productId === query.productId);
          if (!row) return Promise.resolve();
          row.reserved = data.reserved;
          if (data.onHand !== undefined) row.onHand = data.onHand;
          return Promise.resolve();
        },
      };
    },
  };
}

function reservationTable(
  reservations: { id: string; sessionId: string; status: string; expiresAt?: Date }[],
  sequence: { value: number },
): ChargeDatabase['orm']['public']['StockReservation'] {
  return {
    create: (data) => {
      const row = {
        id: `r-${(sequence.value += 1)}`,
        sessionId: data.sessionId,
        status: data.status,
        expiresAt: data.expiresAt,
      };
      reservations.push(row);
      return Promise.resolve(row);
    },
    where: (query) => ({
      first: () => Promise.resolve(match(reservations, query)),
      all: () => Promise.resolve(reservations.filter((row) => matches(row, query))),
      update: (data) => {
        const row = match(reservations, query);
        if (row) Object.assign(row, data);
        return Promise.resolve();
      },
    }),
  };
}

function reservationLines(
  lines: { reservationId: string; productId: string; quantity: number }[],
): ChargeDatabase['orm']['public']['StockReservationLine'] {
  return {
    create: (data) => {
      lines.push(data);
      return Promise.resolve();
    },
    where: (query) => ({
      all: () =>
        Promise.resolve(lines.filter((line) => line.reservationId === query.reservationId)),
    }),
  };
}

function paymentTable(
  payments: {
    id: string;
    reference: string;
    idempotencyKey: string;
    sessionId: string;
    amountInCents: number;
    status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
    gatewayTransactionId: string | null;
    trackingTokenHash: string | null;
  }[],
  sequence: { value: number },
): ChargeDatabase['orm']['public']['Payment'] {
  return {
    create: (data) => {
      const row = {
        id: `p-${(sequence.value += 1)}`,
        reference: data.reference,
        idempotencyKey: data.idempotencyKey,
        sessionId: data.sessionId,
        amountInCents: data.amountInCents,
        status: 'PENDING' as const,
        gatewayTransactionId: null,
        trackingTokenHash: data.trackingTokenHash,
      };
      payments.push(row);
      return Promise.resolve(row);
    },
    where: (query) => ({
      first: () => Promise.resolve(match(payments, query)),
      all: () => Promise.resolve(payments.filter((row) => matches(row, query))),
      forNoKeyUpdate: () => ({ first: () => Promise.resolve(match(payments, query)) }),
      update: (data) => {
        const row = match(payments, query);
        if (row) Object.assign(row, data);
        return Promise.resolve();
      },
    }),
  };
}

function matches(row: object, query: Record<string, string>): boolean {
  return Object.entries(query).every(
    ([key, value]) => String((row as Record<string, unknown>)[key]) === value,
  );
}

function match<T extends object>(rows: T[], query: Record<string, string>): T | null {
  return (
    rows.find((row) =>
      Object.entries(query).every(
        ([key, value]) => String((row as Record<string, unknown>)[key]) === value,
      ),
    ) ?? null
  );
}
