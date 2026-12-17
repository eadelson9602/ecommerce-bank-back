import {
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  Post,
  Put,
  Req,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CHECKOUT_COOKIE,
  CUSTOMER_COOKIE,
  readCookie,
} from '../../../../common/http/session-cookie.js';
import { CurrentCustomerUseCase } from '../../../identity/application/use-cases/current-customer.use-case.js';
import { LinkCheckoutCustomerUseCase } from '../../application/use-cases/link-checkout-customer.use-case.js';
import { SaveCheckoutContactUseCase } from '../../application/use-cases/save-checkout-contact.use-case.js';
import { Result } from '../../../../common/result/result.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import { CheckoutContactDto } from './checkout-contact.dto.js';

@ApiTags('checkout-sessions')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('checkout-sessions')
export class CheckoutContactController {
  constructor(
    private readonly saveContact: SaveCheckoutContactUseCase,
    private readonly linkAccount: LinkCheckoutCustomerUseCase,
    private readonly currentCustomer: CurrentCustomerUseCase,
  ) {}

  @Put('current/contact')
  @ApiOperation({ summary: 'Guardar el correo y la dirección del invitado' })
  @ApiResponse({ status: 409, description: 'El correo ya tiene cuenta' })
  async contact(
    @Req() request: Request,
    @Body() body: CheckoutContactDto,
  ): Promise<CheckoutSession> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    const result = await this.saveContact.execute({
      sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
      customerId: customer.ok ? customer.value.id : undefined,
      ...body,
    });
    return this.reply(result);
  }

  @Post('current/account')
  @ApiCookieAuth(CUSTOMER_COOKIE)
  @ApiOperation({ summary: 'Ligar el carrito a la cuenta que inició sesión' })
  async account(@Req() request: Request): Promise<CheckoutSession> {
    const customer = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    if (!customer.ok) throw new UnauthorizedException('Inicia sesión para continuar');
    return this.reply(
      await this.linkAccount.execute(
        readCookie(request.headers.cookie, CHECKOUT_COOKIE),
        customer.value.id,
      ),
    );
  }

  private reply(
    result: Result<
      CheckoutSession,
      'CHECKOUT_NOT_FOUND' | 'CONTACT_INVALID' | 'EMAIL_ALREADY_REGISTERED' | 'UNAUTHENTICATED'
    >,
  ): CheckoutSession {
    if (result.ok) return result.value;
    if (result.error === 'EMAIL_ALREADY_REGISTERED') {
      throw new ConflictException('Este correo ya tiene cuenta. Inicia sesión para continuar');
    }
    if (result.error === 'CONTACT_INVALID') {
      throw new BadRequestException('El correo y la dirección son obligatorios');
    }
    if (result.error === 'UNAUTHENTICATED') {
      throw new UnauthorizedException('Inicia sesión para continuar');
    }
    throw new NotFoundException('Sesión de checkout no encontrada');
  }
}
