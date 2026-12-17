import { describe, expect, it } from '@jest/globals';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { PasswordHasherPort } from '../../domain/ports/password-hasher.port.js';
import { LoginCustomerUseCase } from './login-customer.use-case.js';
import { OpenCustomerSessionUseCase } from './open-customer-session.use-case.js';

describe('LoginCustomerUseCase', () => {
  it('verifica la clave aunque el correo no exista', async () => {
    const hasher = recordingHasher();
    const useCase = new LoginCustomerUseCase(customers(null), hasher, opener());

    await expect(
      useCase.execute({ email: 'nadie@example.com', password: 'clave-segura' }),
    ).resolves.toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
    expect(hasher.verified).toBe(true);

    const accepted = recordingHasher(true);
    const customer = {
      id: 'c1',
      email: 'ada@example.com',
      passwordHash: 'hash',
    };
    const signed = new LoginCustomerUseCase(customers(customer), accepted, opener());
    await expect(
      signed.execute({ email: 'ada@example.com', password: 'clave-segura' }),
    ).resolves.toEqual({
      ok: true,
      value: { token: 'token', customer: { id: 'c1', email: 'ada@example.com' } },
    });
    await expect(signed.execute({ email: 'ada@example.com', password: 'corta' })).resolves.toEqual({
      ok: false,
      error: 'PASSWORD_INVALID',
    });
  });
});

function recordingHasher(matches = false): PasswordHasherPort & { verified: boolean } {
  return {
    verified: false,
    hash: () => Promise.resolve('hash'),
    verify() {
      this.verified = true;
      return Promise.resolve(matches);
    },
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

function opener(): OpenCustomerSessionUseCase {
  return { execute: () => Promise.resolve('token') } as unknown as OpenCustomerSessionUseCase;
}
