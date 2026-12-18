import { Controller, Get, NotFoundException, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CHECKOUT_COOKIE, readCookie } from '../../../../common/http/session-cookie.js';
import { GetCheckoutSessionUseCase } from '../../application/use-cases/get-checkout-session.use-case.js';

export type CustomerProfileView = {
  id: string | null;
  email: string;
  addressLine: string | null;
  city: string | null;
  region: string | null;
};

@ApiTags('auth')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('customers')
export class CustomersController {
  constructor(private readonly sessions: GetCheckoutSessionUseCase) {}

  @Get('current')
  @ApiOperation({ summary: 'Consultar los datos del cliente asociado a la sesión actual' })
  async current(@Req() request: Request): Promise<CustomerProfileView> {
    const sessionId = readCookie(request.headers.cookie, CHECKOUT_COOKIE) ?? '';
    const session = await this.sessions.execute(sessionId);
    if (!session.ok || !session.value.guestEmail) {
      throw new NotFoundException('Cliente no registrado en esta sesión');
    }
    return {
      id: session.value.customerId,
      email: session.value.guestEmail,
      addressLine: session.value.addressLine,
      city: session.value.city,
      region: session.value.region,
    };
  }
}
