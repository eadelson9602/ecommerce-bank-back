import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Put,
  Req,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CHECKOUT_COOKIE, readCookie } from '../../../../common/http/session-cookie.js';
import { Result } from '../../../../common/result/result.js';
import { QuoteCheckoutUseCase } from '../../application/use-cases/quote-checkout.use-case.js';
import type { CheckoutQuote } from '../../domain/quote.js';
import { CheckoutDeliveryDto } from './checkout-delivery.dto.js';

@ApiTags('checkout-sessions')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('checkout-sessions')
export class CheckoutDeliveryController {
  constructor(private readonly quoteCheckout: QuoteCheckoutUseCase) {}

  @Put('current/delivery')
  @ApiOperation({ summary: 'Guardar la dirección y la modalidad de envío' })
  async save(@Req() request: Request, @Body() body: CheckoutDeliveryDto): Promise<CheckoutQuote> {
    return this.reply(await this.quoteCheckout.save(this.sessionId(request), body));
  }

  @Get('current/quote')
  @ApiOperation({ summary: 'Calcular subtotal, tarifa base, envío y total' })
  async quote(@Req() request: Request): Promise<CheckoutQuote> {
    return this.reply(await this.quoteCheckout.execute(this.sessionId(request)));
  }

  private sessionId(request: Request): string | undefined {
    return readCookie(request.headers.cookie, CHECKOUT_COOKIE);
  }

  private reply(
    result: Result<CheckoutQuote, 'CHECKOUT_NOT_FOUND' | 'SHIPPING_REQUIRED' | 'DELIVERY_INVALID'>,
  ): CheckoutQuote {
    if (result.ok) return result.value;
    if (result.error === 'SHIPPING_REQUIRED' || result.error === 'DELIVERY_INVALID') {
      throw new BadRequestException('Elige una modalidad y completa la dirección');
    }
    throw new NotFoundException('Sesión de checkout no encontrada');
  }
}
