import { describe, expect, it } from '@jest/globals';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { PasswordHasherPort } from '../../domain/ports/password-hasher.port.js';
import { OpenCustomerSessionUseCase } from './open-customer-session.use-case.js';
import { RegisterCustomerUseCase } from './register-customer.use-case.js';

const customer: Customer = {
  id: 'c1',
  email: 'ada@example.com',
  passwordHash: 'hash',
};

describe('RegisterCustomerUseCase', () => {
  it('crea la cuenta y rechaza clave, correo y duplicado', async () => {
    const useCase = new RegisterCustomerUseCase(customers(customer), hasher(), opener());

    await expect(
      useCase.execute({ email: ' Ada@Example.com ', password: 'corta' }),
    ).resolves.toEqual({ ok: false, error: 'PASSWORD_INVALID' });
    await expect(
      useCase.execute({ email: 'sin-arroba', password: 'clave-segura' }),
    ).resolves.toEqual({ ok: false, error: 'EMAIL_INVALID' });
    await expect(
      useCase.execute({ email: 'ada@example.com', password: 'clave-segura' }),
    ).resolves.toEqual({
      ok: true,
      value: { token: 'token-claro', customer: { id: 'c1', email: 'ada@example.com' } },
    });

    const taken = new RegisterCustomerUseCase(
      customers('EMAIL_ALREADY_REGISTERED'),
      hasher(),
      opener(),
    );
    await expect(
      taken.execute({ email: 'ada@example.com', password: 'clave-segura' }),
    ).resolves.toEqual({ ok: false, error: 'EMAIL_ALREADY_REGISTERED' });
  });
});

function customers(created: Customer | 'EMAIL_ALREADY_REGISTERED'): CustomerRepositoryPort {
  return {
    findByEmail: () => Promise.resolve(null),
    findById: () => Promise.resolve(null),
    create: () => Promise.resolve(created),
    remove: () => Promise.resolve(),
  };
}

function hasher(): PasswordHasherPort {
  return { hash: () => Promise.resolve('hash'), verify: () => Promise.resolve(true) };
}

function opener(): OpenCustomerSessionUseCase {
  return { execute: () => Promise.resolve('token-claro') } as unknown as OpenCustomerSessionUseCase;
}
