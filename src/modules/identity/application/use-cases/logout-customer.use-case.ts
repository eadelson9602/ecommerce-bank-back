import { Inject, Injectable } from '@nestjs/common';
import { CUSTOMER_SESSION_REPOSITORY } from '../../domain/identity.tokens.js';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';
import { hashToken } from '../session-token.js';

@Injectable()
export class LogoutCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_SESSION_REPOSITORY)
    private readonly sessions: CustomerSessionRepositoryPort,
  ) {}

  async execute(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.sessions.deleteByTokenHash(hashToken(rawToken));
  }
}
