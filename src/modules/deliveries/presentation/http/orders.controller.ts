import {
  Controller,
  Get,
  NotFoundException,
  Optional,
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
import { GetCheckoutSessionUseCase } from '../../../checkout/application/use-cases/get-checkout-session.use-case.js';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import {
  TrackOrderUseCase,
  type OrderView,
} from '../../../payments/application/use-cases/track-order.use-case.js';
import { ListDeliveriesByReferenceUseCase } from '../../application/use-cases/list-deliveries-by-reference.use-case.js';
import type { Delivery } from '../../domain/models/delivery.model.js';

export type OrderWithDeliveryView = OrderView & {
  delivery?: Delivery | null;
};

@ApiTags('orders')
@ApiCookieAuth(CUSTOMER_COOKIE)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly currentCustomer: CurrentCustomerUseCase,
    private readonly orders: TrackOrderUseCase,
    @Optional() private readonly deliveries?: ListDeliveriesByReferenceUseCase,
    @Optional() private readonly checkoutSessions?: GetCheckoutSessionUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar las compras del cliente o de la sesión actual' })
  async list(@Req() request: Request): Promise<OrderView[]> {
    const customerId = await this.resolveCustomerId(request);
    if (!customerId) throw new UnauthorizedException('Inicia sesión para ver tus compras');
    return this.orders.list(customerId);
  }

  @Get(':reference')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Consultar una compra con la sesión o el enlace de seguimiento' })
  async read(
    @Req() request: Request,
    @Param('reference') reference: string,
    @Query('token') token?: string,
  ): Promise<OrderWithDeliveryView> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    const result = await this.orders.read({
      reference,
      token,
      sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      customerId: customer.ok ? customer.value.id : undefined,
    });
    if (!result.ok) {
      if (result.error === 'FORBIDDEN') {
        throw new UnauthorizedException('No puedes ver esta compra');
      }
      throw new NotFoundException('Compra no encontrada');
    }
    if (!this.deliveries) return result.value;
    const assigned = await this.deliveries.execute(reference);
    return { ...result.value, delivery: assigned.ok ? (assigned.value[0] ?? null) : null };
  }

  private async resolveCustomerId(request: Request): Promise<string | null> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    if (customer.ok) return customer.value.id;
    const sessionId = readCookie(request.headers.cookie, CHECKOUT_COOKIE);
    if (!sessionId || !this.checkoutSessions) return null;
    const session = await this.checkoutSessions.execute(sessionId);
    return session.ok ? session.value.customerId : null;
  }
}
