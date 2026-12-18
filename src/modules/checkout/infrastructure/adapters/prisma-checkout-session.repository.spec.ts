import { afterEach, describe, expect, it } from '@jest/globals';
import type { CheckoutDatabase } from './prisma-checkout-session.repository.js';
import { PrismaCheckoutSessionRepository } from './prisma-checkout-session.repository.js';

describe('PrismaCheckoutSessionRepository', () => {
  const previousUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it('abre un carrito vacío y suma la línea de un producto', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const repository = new PrismaCheckoutSessionRepository(memory());

    const created = await repository.create();
    await repository.upsertLine(created.id, 'p1', 1);
    const saved = await repository.upsertLine(created.id, 'p1', 2);

    expect(saved).toEqual(
      expect.objectContaining({
        productSubtotalInCents: 3_700_000,
        lines: [expect.objectContaining({ productId: 'p1', quantity: 2, availableUnits: 10 })],
      }),
    );
  });

  it('cambia y quita la línea, y avisa si el producto no existe', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const repository = new PrismaCheckoutSessionRepository(memory());
    const created = await repository.create();
    await repository.upsertLine(created.id, 'p1', 1);

    const updated = await repository.updateLine(created.id, 'p1', 3);
    expect(updated).toEqual(expect.objectContaining({ productSubtotalInCents: 5_550_000 }));
    await expect(repository.upsertLine(created.id, 'p1', 99)).resolves.toBe('OUT_OF_STOCK');
    await expect(repository.updateLine(created.id, 'p1', 99)).resolves.toBe('OUT_OF_STOCK');
    await expect(repository.upsertLine(created.id, 'ausente', 1)).resolves.toBe(
      'PRODUCT_NOT_FOUND',
    );
    await expect(repository.removeLine(created.id, 'p1')).resolves.toEqual(
      expect.objectContaining({ lines: [], productSubtotalInCents: 0 }),
    );
    await expect(repository.updateLine(created.id, 'p1', 1)).resolves.toBe('LINE_NOT_FOUND');
    await expect(repository.removeLine(created.id, 'p1')).resolves.toBe('LINE_NOT_FOUND');
    await expect(repository.upsertLine('no-esta', 'p1', 1)).resolves.toBe('CHECKOUT_NOT_FOUND');
    await expect(repository.findById('no-esta')).resolves.toBeNull();
    const contact = await repository.saveContact(created.id, {
      guestEmail: 'ada@example.com',
      addressLine: 'Calle 1',
      city: 'Bogotá',
      region: 'Cundinamarca',
    });
    expect(contact).toEqual(
      expect.objectContaining({ guestEmail: 'ada@example.com', city: 'Bogotá' }),
    );
    await expect(repository.linkCustomer(created.id, 'c1', 'ada@example.com')).resolves.toEqual(
      expect.objectContaining({ customerId: 'c1' }),
    );
    await expect(
      repository.saveContact('no-esta', {
        guestEmail: 'ada@example.com',
        addressLine: 'Calle 1',
        city: 'Bogotá',
        region: 'Cundinamarca',
      }),
    ).resolves.toBe('CHECKOUT_NOT_FOUND');
  });

  it('exige la url de la base', async () => {
    delete process.env.DATABASE_URL;
    const repository = new PrismaCheckoutSessionRepository(memory());

    await expect(repository.create()).rejects.toThrow('DATABASE_URL no está configurada');
  });
});

function memory(): CheckoutDatabase {
  const sessions = new Map<
    string,
    {
      guestEmail: string | null;
      addressLine: string | null;
      city: string | null;
      region: string | null;
      customerId: string | null;
      shippingMethod: string | null;
    }
  >();
  const lines: { id: string; sessionId: string; productId: string; quantity: number }[] = [];
  let sequence = 0;
  const product = {
    id: 'p1',
    name: 'Café',
    priceInCents: 1_850_000,
    imageSrc: '/media/cafe.webp',
    imageSrcSet: '/media/cafe.webp 768w',
    imageAvifSrcSet: '/media/cafe.avif 768w',
    imageWidth: 1200,
    imageHeight: 900,
    inventory: { onHand: 12, reserved: 2 },
  };
  return {
    orm: {
      public: {
        CheckoutSession: {
          create() {
            const id = `s${sequence++}`;
            sessions.set(id, emptyContact());
            return Promise.resolve({ id });
          },
          where({ id }) {
            return {
              update(data: Record<string, string | null>) {
                const current = sessions.get(id);
                if (current) sessions.set(id, { ...current, ...data });
                return Promise.resolve(undefined);
              },
            };
          },
          include(_relation: string, refine?: (child: object) => unknown) {
            refine?.(this);
            return this;
          },
          first({ id }) {
            const session = sessions.get(id);
            if (!session) return Promise.resolve(null);
            return Promise.resolve({
              id,
              ...session,
              lines: lines
                .filter((line) => line.sessionId === id)
                .map((line) => ({ ...line, product })),
            });
          },
        },
        Product: {
          where() {
            return { update: () => Promise.resolve(undefined) };
          },
          include(_relation: string, refine?: (child: object) => unknown) {
            refine?.(this);
            return this;
          },
          create() {
            return Promise.resolve({ id: 'p1' });
          },
          first({ id }) {
            return Promise.resolve(id === 'p1' ? { id, ...product } : null);
          },
        },
        CheckoutLine: {
          create(data) {
            lines.push({ id: `l${sequence++}`, ...data });
            return Promise.resolve(data);
          },
          where(query) {
            return {
              first: () => Promise.resolve(lines.find((line) => matches(line, query)) ?? null),
              update: (data: { quantity: number }) => {
                const line = lines.find((item) => matches(item, query));
                if (line) line.quantity = data.quantity;
                return Promise.resolve(undefined);
              },
              delete: () => {
                const index = lines.findIndex((line) => matches(line, query));
                if (index >= 0) lines.splice(index, 1);
                return Promise.resolve(undefined);
              },
            };
          },
        },
      },
    },
  };
}

function emptyContact() {
  return {
    guestEmail: null,
    addressLine: null,
    city: null,
    region: null,
    customerId: null,
    shippingMethod: null,
  };
}

function matches(
  line: { id: string; sessionId: string; productId: string },
  query: Record<string, string>,
): boolean {
  return Object.entries(query).every(([key, value]) => line[key as keyof typeof line] === value);
}
