import { afterEach, describe, expect, it } from '@jest/globals';
import { PrismaDeliveryRepository, type DeliveryDatabase } from './prisma-delivery.repository.js';

describe('PrismaDeliveryRepository', () => {
  const previousUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it('hidrata la entrega asignada con dirección y líneas desde Prisma', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const repository = new PrismaDeliveryRepository(memory());

    await expect(repository.listByReference('ref-1')).resolves.toEqual([
      {
        id: 'd1',
        reference: 'ref-1',
        status: 'ASIGNADA',
        addressLine: 'Calle 10 # 20-30',
        city: 'Bogotá',
        region: 'Cundinamarca',
        shippingMethod: 'URBAN',
        lines: [{ productId: 'p1', quantity: 2 }],
      },
    ]);
    await expect(repository.listByReference('sin-pago')).resolves.toEqual([
      {
        id: 'd2',
        reference: 'sin-pago',
        status: 'ASIGNADA',
        addressLine: null,
        city: null,
        region: null,
        shippingMethod: null,
        lines: [],
      },
    ]);
  });

  it('devuelve lista vacía cuando no hay base configurada', async () => {
    delete process.env.DATABASE_URL;
    const repository = new PrismaDeliveryRepository(memory());

    await expect(repository.listByReference('ref-1')).resolves.toEqual([]);
  });
});

function memory(): DeliveryDatabase {
  return {
    orm: {
      public: {
        Delivery: {
          where({ reference }) {
            return {
              all: () => {
                if (reference === 'ref-1') {
                  return Promise.resolve([
                    { id: 'd1', paymentId: 'pay-1', reference: 'ref-1', status: 'ASIGNADA' },
                  ]);
                }
                if (reference === 'sin-pago') {
                  return Promise.resolve([
                    { id: 'd2', paymentId: 'ausente', reference: 'sin-pago', status: 'ASIGNADA' },
                  ]);
                }
                return Promise.resolve([]);
              },
            };
          },
        },
        DeliveryLine: {
          where({ deliveryId }) {
            return {
              all: () =>
                Promise.resolve(deliveryId === 'd1' ? [{ productId: 'p1', quantity: 2 }] : []),
            };
          },
        },
        Payment: {
          where({ id }) {
            return {
              first: () => Promise.resolve(id === 'pay-1' ? { sessionId: 's1' } : null),
            };
          },
        },
        CheckoutSession: {
          where({ id }) {
            return {
              first: () =>
                Promise.resolve(
                  id === 's1'
                    ? {
                        addressLine: 'Calle 10 # 20-30',
                        city: 'Bogotá',
                        region: 'Cundinamarca',
                        shippingMethod: 'URBAN',
                      }
                    : null,
                ),
            };
          },
        },
      },
    },
  };
}
