import { afterEach, describe, expect, it } from '@jest/globals';
import { PrismaCustomerRepository, type IdentityDatabase } from './prisma-customer.repository.js';

describe('PrismaCustomerRepository', () => {
  const previousUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it('crea la cuenta y abre una sesión que caduca', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const repository = new PrismaCustomerRepository(memory());
    const created = await repository.create({ email: 'ada@example.com', passwordHash: 'hash' });
    if (typeof created === 'string') throw new Error(created);

    await expect(repository.upsertGuest('ada@example.com')).resolves.toEqual(created);
    await expect(repository.upsertGuest('guest@example.com')).resolves.toMatchObject({
      email: 'guest@example.com',
    });
    await expect(repository.findByEmail('ada@example.com')).resolves.toEqual(created);
    await expect(
      repository.create({ email: 'ada@example.com', passwordHash: 'hash' }),
    ).resolves.toBe('EMAIL_ALREADY_REGISTERED');
    await repository.save({
      tokenHash: 'abc',
      customerId: created.id,
      expiresAt: new Date(Date.now() + 1000),
    });
    await expect(repository.findCustomerId('abc', new Date())).resolves.toBe(created.id);
    await repository.save({
      tokenHash: 'viejo',
      customerId: created.id,
      expiresAt: new Date(Date.now() - 1000),
    });
    await expect(repository.findCustomerId('viejo', new Date())).resolves.toBeNull();
    await repository.deleteByTokenHash('abc');
    await repository.remove(created.id);
    await expect(repository.findByEmail('ada@example.com')).resolves.toBeNull();
    await expect(repository.findById('no')).resolves.toBeNull();
  });

  it('exige la url de la base', async () => {
    delete process.env.DATABASE_URL;
    const repository = new PrismaCustomerRepository(memory());

    await expect(repository.findByEmail('ada@example.com')).rejects.toThrow(
      'DATABASE_URL no está configurada',
    );
  });
});

function memory(): IdentityDatabase {
  const customers: { id: string; email: string; passwordHash: string }[] = [];
  const sessions: { tokenHash: string; customerId: string; expiresAt: Date }[] = [];
  let sequence = 0;
  return {
    orm: {
      public: {
        Customer: {
          create(data) {
            if (customers.some((customer) => customer.email === data.email)) {
              return Promise.reject(new Error('unique constraint'));
            }
            const row = { id: `c${sequence++}`, ...data };
            customers.push(row);
            return Promise.resolve(row);
          },
          where(query) {
            return {
              first: () =>
                Promise.resolve(
                  customers.find((customer) =>
                    query.email ? customer.email === query.email : customer.id === query.id,
                  ) ?? null,
                ),
              delete: () => {
                const index = customers.findIndex((customer) =>
                  query.id ? customer.id === query.id : customer.email === query.email,
                );
                if (index >= 0) customers.splice(index, 1);
                return Promise.resolve(undefined);
              },
            };
          },
        },
        CustomerSession: {
          create(data) {
            sessions.push(data);
            return Promise.resolve(data);
          },
          where(query) {
            return {
              first: () =>
                Promise.resolve(
                  sessions.find((session) => session.tokenHash === query.tokenHash) ?? null,
                ),
              delete: () => {
                const index = sessions.findIndex(
                  (session) => session.tokenHash === query.tokenHash,
                );
                if (index >= 0) sessions.splice(index, 1);
                return Promise.resolve(undefined);
              },
            };
          },
        },
      },
    },
  };
}
