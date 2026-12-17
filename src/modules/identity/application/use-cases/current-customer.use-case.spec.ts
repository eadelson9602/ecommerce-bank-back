import { describe, expect, it } from '@jest/globals';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';
import { hashToken } from '../session-token.js';
import { CurrentCustomerUseCase } from './current-customer.use-case.js';
import { OpenCustomerSessionUseCase } from './open-customer-session.use-case.js';

const customer: Customer = { id: 'c1', email: 'ada@example.com', passwordHash: 'hash' };

describe('CurrentCustomerUseCase', () => {
  it('lee la cuenta del hash y niega un token vacío o vencido', async () => {
    const sessions = recordingSessions('c1');
    const useCase = new CurrentCustomerUseCase(sessions, customers(customer));

    await expect(useCase.execute(undefined)).resolves.toEqual({
      ok: false,
      error: 'UNAUTHENTICATED',
    });
    await expect(useCase.execute('token-claro')).resolves.toEqual({
      ok: true,
      value: { id: 'c1', email: 'ada@example.com' },
    });
    expect(sessions.lookups).toEqual([hashToken('token-claro')]);

    const missing = new CurrentCustomerUseCase(recordingSessions(null), customers(customer));
    await expect(missing.execute('token-claro')).resolves.toEqual({
      ok: false,
      error: 'UNAUTHENTICATED',
    });
    const orphan = new CurrentCustomerUseCase(recordingSessions('c1'), customers(null));
    await expect(orphan.execute('token-claro')).resolves.toEqual({
      ok: false,
      error: 'UNAUTHENTICATED',
    });
  });

  it('guarda el hash y devuelve el token en claro una sola vez', async () => {
    const sessions = recordingSessions(null);
    const opener = new OpenCustomerSessionUseCase(sessions);

    const raw = await opener.execute('c1');

    expect(raw.length).toBeGreaterThan(20);
    expect(sessions.saved[0]).toMatchObject({
      tokenHash: hashToken(raw),
      customerId: 'c1',
    });
  });
});

function recordingSessions(found: string | null): CustomerSessionRepositoryPort & {
  lookups: string[];
  saved: { tokenHash: string; customerId: string }[];
} {
  const lookups: string[] = [];
  const saved: { tokenHash: string; customerId: string }[] = [];
  return {
    lookups,
    saved,
    save: (input) => {
      saved.push(input);
      return Promise.resolve();
    },
    findCustomerId: (tokenHash) => {
      lookups.push(tokenHash);
      return Promise.resolve(found);
    },
    deleteByTokenHash: () => Promise.resolve(),
  };
}

function customers(found: Customer | null): CustomerRepositoryPort {
  return {
    findByEmail: () => Promise.resolve(found),
    findById: () => Promise.resolve(found),
    create: () => Promise.resolve('EMAIL_ALREADY_REGISTERED'),
    remove: () => Promise.resolve(),
  };
}
