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
import { TrackOrderUseCase } from '../../../payments/application/use-cases/track-order.use-case.js';
import { ListDeliveriesByReferenceUseCase } from '../../application/use-cases/list-deliveries-by-reference.use-case.js';
import type { Delivery } from '../../domain/models/delivery.model.js';

@ApiTags('deliveries')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('deliveries')
export class DeliveriesController {
  constructor(
    private readonly currentCustomer: CurrentCustomerUseCase,
    private readonly orders: TrackOrderUseCase,
    private readonly deliveries: ListDeliveriesByReferenceUseCase,
  ) {}

  @Get(':reference')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Consultar la entrega asignada a una transacción' })
  async listByReference(
    @Req() request: Request,
    @Param('reference') reference: string,
    @Query('token') token?: string,
  ): Promise<readonly Delivery[]> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    const access = await this.orders.read({
      reference,
      token,
      sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      customerId: customer.ok ? customer.value.id : undefined,
    });
    if (!access.ok) {
      if (access.error === 'FORBIDDEN') {
        throw new UnauthorizedException('No puedes ver esta entrega');
      }
      throw new NotFoundException('Entrega no encontrada');
    }
    const found = await this.deliveries.execute(reference);
    return found.ok ? found.value : [];
  }
}
