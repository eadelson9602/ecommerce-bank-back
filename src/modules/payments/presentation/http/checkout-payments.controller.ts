import {
  BadGatewayException,
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RateLimitGuard } from '../../../../common/http/rate-limit.guard.js';
import { CHECKOUT_COOKIE, readCookie } from '../../../../common/http/session-cookie.js';
import { Result } from '../../../../common/result/result.js';
import { ChargeCheckoutUseCase } from '../../application/use-cases/charge-checkout.use-case.js';
import type { ChargeError } from '../../application/use-cases/charge-checkout.use-case.js';
import type { CheckoutPayment } from '../../domain/ports/charge.repository.port.js';
import { ChargeCheckoutDto } from './charge-checkout.dto.js';

type PaymentView = {
  reference: string;
  status: CheckoutPayment['status'];
  amountInCents: number;
  threeDsHtml: string | null;
  trackingToken: string | null;
};

type SessionPaymentView = {
  payment: (PaymentView & { productId: string | null }) | null;
};

@ApiTags('checkout-sessions')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller()
export class CheckoutPaymentsController {
  constructor(private readonly charges: ChargeCheckoutUseCase) {}

  @Get('checkout-sessions/current/payment')
  @ApiOperation({ summary: 'Consultar la transacción más reciente de la sesión actual' })
  async latest(@Req() request: Request): Promise<SessionPaymentView> {
    const result = await this.charges.readLatest(
      readCookie(request.headers.cookie, CHECKOUT_COOKIE),
    );
    if (!result.ok || !result.value) return { payment: null };
    return {
      payment: {
        ...view(result.value),
        productId: result.value.productId,
      },
    };
  }

  @Post('checkout-sessions/current/payments')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Reservar el stock y crear el cobro con un token de un solo uso' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async pay(
    @Req() request: Request,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: ChargeCheckoutDto,
  ): Promise<PaymentView> {
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw new BadRequestException('Falta la clave de idempotencia');
    }
    if (/^\d{13,19}$/.test(body.cardToken)) {
      throw new BadRequestException('El token de la tarjeta no es válido');
    }
    const result = await this.charges.execute({
      sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      idempotencyKey,
      cardToken: body.cardToken,
      acceptanceToken: body.acceptanceToken,
    });
    return this.reply(result);
  }

  @Get('transactions/:reference')
  @ApiOperation({ summary: 'Consultar el estado del cobro de esta sesión' })
  async read(@Req() request: Request, @Param('reference') reference: string): Promise<PaymentView> {
    const result = await this.charges.read(
      readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      reference,
    );
    if (!result.ok) throw new NotFoundException('Transacción no encontrada');
    return view(result.value);
  }

  private reply(result: Result<CheckoutPayment, ChargeError>): PaymentView {
    if (result.ok) return view(result.value);
    if (result.error === 'OUT_OF_STOCK') {
      throw new ConflictException('No hay stock suficiente para completar la compra');
    }
    if (result.error === 'GATEWAY_NOT_CONFIGURED') {
      throw new ServiceUnavailableException('La pasarela no está configurada');
    }
    if (result.error === 'GATEWAY_REJECTED') {
      throw new BadGatewayException('No se pudo cobrar la tarjeta');
    }
    if (result.error === 'DELIVERY_REQUIRED') {
      throw new BadRequestException('Elige una modalidad y completa la dirección');
    }
    throw new NotFoundException('Sesión de checkout no encontrada');
  }
}

function view(payment: CheckoutPayment): PaymentView {
  return {
    reference: payment.reference,
    status: payment.status,
    amountInCents: payment.amountInCents,
    threeDsHtml: payment.threeDsHtml ?? null,
    trackingToken: payment.trackingToken ?? null,
  };
}
