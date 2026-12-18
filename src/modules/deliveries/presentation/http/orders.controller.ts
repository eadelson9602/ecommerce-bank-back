import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CUSTOMER_COOKIE, readCookie } from '../../../../common/http/session-cookie.js';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';

@ApiTags('orders')
@ApiCookieAuth(CUSTOMER_COOKIE)
@Controller('orders')
export class OrdersController {
  constructor(private readonly currentCustomer: CurrentCustomerUseCase) {}

  @Get()
  @ApiOperation({ summary: 'Listar las compras de la cuenta' })
  async list(@Req() request: Request): Promise<readonly never[]> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    if (!customer.ok) throw new UnauthorizedException('Inicia sesión para ver tus compras');
    return [];
  }
}
