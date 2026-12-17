import { describe, expect, it } from '@jest/globals';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';
import { hashToken } from '../session-token.js';
import { LogoutCustomerUseCase } from './logout-customer.use-case.js';

describe('LogoutCustomerUseCase', () => {
  it('borra la sesión por el hash y no hace nada sin token', async () => {
    const deleted: string[] = [];
    const sessions: CustomerSessionRepositoryPort = {
      save: () => Promise.resolve(),
      findCustomerId: () => Promise.resolve(null),
      deleteByTokenHash: (tokenHash) => {
        deleted.push(tokenHash);
        return Promise.resolve();
      },
    };
    const useCase = new LogoutCustomerUseCase(sessions);

    await useCase.execute(undefined);
    await useCase.execute('token-claro');

    expect(deleted).toEqual([hashToken('token-claro')]);
  });
});
