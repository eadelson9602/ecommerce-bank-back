import { Inject, Injectable } from '@nestjs/common';
import { normalizeEmail } from '../../../../common/text/email.js';
import { Result } from '../../../../common/result/result.js';
import { CUSTOMER_REPOSITORY, PASSWORD_HASHER } from '../../domain/identity.tokens.js';
import type { CustomerProfile } from '../../domain/models/customer.model.js';
import { parsePassword } from '../../domain/password.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { PasswordHasherPort } from '../../domain/ports/password-hasher.port.js';
import { OpenCustomerSessionUseCase } from './open-customer-session.use-case.js';

export type RegisterError = 'PASSWORD_INVALID' | 'EMAIL_INVALID' | 'EMAIL_ALREADY_REGISTERED';

@Injectable()
export class RegisterCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    private readonly openSession: OpenCustomerSessionUseCase,
  ) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<Result<{ token: string; customer: CustomerProfile }, RegisterError>> {
    const password = parsePassword(input.password);
    if (!password.ok) return password;
    const email = normalizeEmail(input.email);
    if (!email.includes('@')) return Result.fail('EMAIL_INVALID');
    const created = await this.customers.create({
      email,
      passwordHash: await this.hasher.hash(password.value),
    });
    if (typeof created === 'string') return Result.fail(created);
    const token = await this.openSession.execute(created.id);
    return Result.ok({ token, customer: { id: created.id, email: created.email } });
  }
}
