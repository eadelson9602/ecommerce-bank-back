import { Inject, Injectable } from '@nestjs/common';
import { normalizeEmail } from '../../../../common/text/email.js';
import { Result } from '../../../../common/result/result.js';
import { CUSTOMER_REPOSITORY, PASSWORD_HASHER } from '../../domain/identity.tokens.js';
import type { CustomerProfile } from '../../domain/models/customer.model.js';
import { parsePassword } from '../../domain/password.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { PasswordHasherPort } from '../../domain/ports/password-hasher.port.js';
import { OpenCustomerSessionUseCase } from './open-customer-session.use-case.js';

const UNKNOWN_PASSWORD_HASH = '$2b$10$3cHepMJb2yicDQ9LUw0F6OQ0jCN6rYt3Yxc4xeVEKvHGPRaFXIzuC';

@Injectable()
export class LoginCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    private readonly openSession: OpenCustomerSessionUseCase,
  ) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<
    Result<{ token: string; customer: CustomerProfile }, 'PASSWORD_INVALID' | 'INVALID_CREDENTIALS'>
  > {
    const password = parsePassword(input.password);
    if (!password.ok) return password;
    const customer = await this.customers.findByEmail(normalizeEmail(input.email));
    const matches = await this.hasher.verify(
      password.value,
      customer?.passwordHash ?? UNKNOWN_PASSWORD_HASH,
    );
    if (!customer || !matches) return Result.fail('INVALID_CREDENTIALS');
    const token = await this.openSession.execute(customer.id);
    return Result.ok({ token, customer: { id: customer.id, email: customer.email } });
  }
}
