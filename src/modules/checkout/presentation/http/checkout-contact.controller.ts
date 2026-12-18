import { BadRequestException, Body, Controller, NotFoundException, Put, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CHECKOUT_COOKIE, readCookie } from '../../../../common/http/session-cookie.js';
import { Result } from '../../../../common/result/result.js';
import { SaveCheckoutContactUseCase } from '../../application/use-cases/save-checkout-contact.use-case.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import { CheckoutContactDto } from './checkout-contact.dto.js';

type ContactFailure = 'CHECKOUT_NOT_FOUND' | 'CONTACT_INVALID';

@ApiTags('checkout-sessions')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('checkout-sessions')
export class CheckoutContactController {
  constructor(private readonly saveContact: SaveCheckoutContactUseCase) {}

  @Put('current/contact')
  @ApiOperation({ summary: 'Guardar el correo y la dirección de entrega' })
  async contact(
    @Req() request: Request,
    @Body() body: CheckoutContactDto,
  ): Promise<CheckoutSession> {
    return this.reply(
      await this.saveContact.execute({
        sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
        ...body,
      }),
    );
  }

  private reply(result: Result<CheckoutSession, ContactFailure>): CheckoutSession {
    if (result.ok) return result.value;
    if (result.error === 'CONTACT_INVALID') {
      throw new BadRequestException('El correo y la dirección son obligatorios');
    }
    throw new NotFoundException('Sesión de checkout no encontrada');
  }
}
