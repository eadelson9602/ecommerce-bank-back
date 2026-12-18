import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RateLimitGuard } from '../../../../common/http/rate-limit.guard.js';
import {
  CHECKOUT_COOKIE,
  CUSTOMER_COOKIE,
  readCookie,
} from '../../../../common/http/session-cookie.js';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import {
  TrackOrderUseCase,
  type OrderView,
} from '../../../payments/application/use-cases/track-order.use-case.js';

@ApiTags('orders')
@ApiCookieAuth(CUSTOMER_COOKIE)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly currentCustomer: CurrentCustomerUseCase,
    private readonly orders: TrackOrderUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar las compras de la cuenta' })
  async list(@Req() request: Request): Promise<OrderView[]> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    if (!customer.ok) throw new UnauthorizedException('Inicia sesión para ver tus compras');
    return this.orders.list(customer.value.id);
  }

  @Get(':reference')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Consultar una compra con la sesión o el enlace de seguimiento' })
  async read(
    @Req() request: Request,
    @Param('reference') reference: string,
    @Query('token') token?: string,
  ): Promise<OrderView> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    const result = await this.orders.read({
      reference,
      token,
      sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      customerId: customer.ok ? customer.value.id : undefined,
    });
    if (result.ok) return result.value;
    if (result.error === 'FORBIDDEN') throw new UnauthorizedException('No puedes ver esta compra');
    throw new NotFoundException('Compra no encontrada');
  }
}
