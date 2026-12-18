import { Inject, Injectable } from '@nestjs/common';
import { CHECKOUT_COOKIE_MAX_AGE } from '../../../../common/http/session-cookie.js';
import { CUSTOMER_SESSION_REPOSITORY } from '../../domain/identity.tokens.js';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';
import { newSessionToken } from '../session-token.js';

@Injectable()
export class OpenCustomerSessionUseCase {
  constructor(
    @Inject(CUSTOMER_SESSION_REPOSITORY)
    private readonly sessions: CustomerSessionRepositoryPort,
  ) {}

  async execute(customerId: string): Promise<string> {
    const token = newSessionToken();
    const expiresAt = new Date(Date.now() + CHECKOUT_COOKIE_MAX_AGE * 1000);
    await this.sessions.save({ tokenHash: token.hash, customerId, expiresAt });
    return token.raw;
  }
}
