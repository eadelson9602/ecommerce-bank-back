import { Inject, Injectable } from '@nestjs/common';
import { normalizeEmail } from '../../../../common/text/email.js';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../domain/checkout.tokens.js';
import type {
  CheckoutContact,
  CheckoutSession,
} from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';

export type SaveContactError = 'CHECKOUT_NOT_FOUND' | 'CONTACT_INVALID';

@Injectable()
export class SaveCheckoutContactUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
  ) {}

  async execute(input: {
    sessionId?: string;
    email: string;
    addressLine: string;
    city: string;
    region: string;
  }): Promise<Result<CheckoutSession, SaveContactError>> {
    if (!input.sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    const contact = cleanContact(input);
    if (!contact) return Result.fail('CONTACT_INVALID');
    return this.saved(await this.sessions.saveContact(input.sessionId, contact));
  }

  private saved(
    value: CheckoutSession | 'CHECKOUT_NOT_FOUND',
  ): Result<CheckoutSession, SaveContactError> {
    if (value === 'CHECKOUT_NOT_FOUND') return Result.fail(value);
    return Result.ok(value);
  }
}

function cleanContact(input: {
  email: string;
  addressLine: string;
  city: string;
  region: string;
}): CheckoutContact | null {
  const guestEmail = normalizeEmail(input.email);
  const addressLine = input.addressLine.trim();
  const city = input.city.trim();
  const region = input.region.trim();
  if (!guestEmail.includes('@') || !addressLine || !city || !region) return null;
  return { guestEmail, addressLine, city, region };
}
