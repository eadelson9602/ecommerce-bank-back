import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  CHECKOUT_COOKIE,
  readCookie,
  sessionCookie,
} from '../../../../common/http/session-cookie.js';
import { ChangeCheckoutLineUseCase } from '../../application/use-cases/change-checkout-line.use-case.js';
import { CreateCheckoutSessionUseCase } from '../../application/use-cases/create-checkout-session.use-case.js';
import { GetCheckoutSessionUseCase } from '../../application/use-cases/get-checkout-session.use-case.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import { CheckoutLineDto, CheckoutQuantityDto } from './checkout-line.dto.js';

@ApiTags('checkout-sessions')
@ApiCookieAuth(CHECKOUT_COOKIE)
@Controller('checkout-sessions')
export class CheckoutSessionsController {
  constructor(
    private readonly createSession: CreateCheckoutSessionUseCase,
    private readonly getSession: GetCheckoutSessionUseCase,
    private readonly changeLine: ChangeCheckoutLineUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Abrir una sesión de checkout' })
  @ApiResponse({ status: 201, description: 'Sesión creada y guardada en la cookie' })
  async create(@Res({ passthrough: true }) response: Response): Promise<CheckoutSession> {
    const result = await this.createSession.execute();
    if (!result.ok) throw new NotFoundException('Sesión de checkout no encontrada');
    response.append('Set-Cookie', sessionCookie(CHECKOUT_COOKIE, result.value.id));
    return result.value;
  }

  @Get('current')
  @ApiOperation({ summary: 'Leer el carrito de la cookie' })
  @ApiResponse({ status: 200, description: 'Carrito actual' })
  @ApiResponse({ status: 404, description: 'No hay sesión de checkout' })
  async current(@Req() request: Request): Promise<CheckoutSession> {
    return this.found(
      await this.getSession.execute(readCookie(request.headers.cookie, CHECKOUT_COOKIE) ?? ''),
    );
  }

  @Post('current/lines')
  @ApiOperation({ summary: 'Agregar o reemplazar un producto del carrito' })
  @ApiResponse({ status: 201, description: 'Línea guardada' })
  @ApiResponse({ status: 400, description: 'La cantidad está fuera de 1 a 10' })
  async add(@Req() request: Request, @Body() body: CheckoutLineDto): Promise<CheckoutSession> {
    return this.changed(
      await this.changeLine.execute({
        sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
        productId: body.productId,
        quantity: body.quantity,
        change: 'upsert',
      }),
    );
  }

  @Patch('current/lines/:productId')
  @ApiOperation({ summary: 'Cambiar la cantidad de un producto' })
  async update(
    @Req() request: Request,
    @Param('productId', new ParseUUIDPipe({ version: '7' })) productId: string,
    @Body() body: CheckoutQuantityDto,
  ): Promise<CheckoutSession> {
    return this.changed(
      await this.changeLine.execute({
        sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
        productId,
        quantity: body.quantity,
        change: 'update',
      }),
    );
  }

  @Delete('current/lines/:productId')
  @ApiOperation({ summary: 'Quitar un producto del carrito' })
  async remove(
    @Req() request: Request,
    @Param('productId', new ParseUUIDPipe({ version: '7' })) productId: string,
  ): Promise<CheckoutSession> {
    return this.changed(
      await this.changeLine.execute({
        sessionId: readCookie(request.headers.cookie, CHECKOUT_COOKIE),
        productId,
        change: 'remove',
      }),
    );
  }

  private found(
    result: Awaited<ReturnType<GetCheckoutSessionUseCase['execute']>>,
  ): CheckoutSession {
    if (!result.ok) throw new NotFoundException('Sesión de checkout no encontrada');
    return result.value;
  }

  private changed(
    result: Awaited<ReturnType<ChangeCheckoutLineUseCase['execute']>>,
  ): CheckoutSession {
    if (result.ok) return result.value;
    if (result.error === 'QUANTITY_OUT_OF_RANGE') {
      throw new BadRequestException('La cantidad debe estar entre 1 y 10');
    }
    if (result.error === 'OUT_OF_STOCK') {
      throw new ConflictException('No hay stock suficiente para este producto');
    }
    if (result.error === 'PRODUCT_NOT_FOUND') throw new NotFoundException('Producto no encontrado');
    throw new NotFoundException('Sesión de checkout no encontrada');
  }
}
