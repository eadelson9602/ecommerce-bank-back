import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  CUSTOMER_COOKIE,
  clearCookie,
  readCookie,
  sessionCookie,
} from '../../../../common/http/session-cookie.js';
import { CurrentCustomerUseCase } from '../../application/use-cases/current-customer.use-case.js';
import { LoginCustomerUseCase } from '../../application/use-cases/login-customer.use-case.js';
import { LogoutCustomerUseCase } from '../../application/use-cases/logout-customer.use-case.js';
import { RegisterCustomerUseCase } from '../../application/use-cases/register-customer.use-case.js';
import type { CustomerProfile } from '../../domain/models/customer.model.js';
import { RateLimitGuard } from '../../../../common/http/rate-limit.guard.js';
import { CredentialsDto } from './credentials.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerCustomer: RegisterCustomerUseCase,
    private readonly loginCustomer: LoginCustomerUseCase,
    private readonly logoutCustomer: LogoutCustomerUseCase,
    private readonly currentCustomer: CurrentCustomerUseCase,
  ) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Crear la cuenta y abrir su sesión' })
  @ApiResponse({ status: 201, description: 'Cuenta creada' })
  @ApiResponse({ status: 409, description: 'El correo ya tiene cuenta' })
  async register(
    @Body() body: CredentialsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CustomerProfile> {
    const result = await this.registerCustomer.execute(body);
    if (!result.ok) throw this.failure(result.error);
    response.append('Set-Cookie', sessionCookie(CUSTOMER_COOKIE, result.value.token));
    return result.value.customer;
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiResponse({ status: 401, description: 'Correo o clave no válidos' })
  async login(
    @Body() body: CredentialsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CustomerProfile> {
    const result = await this.loginCustomer.execute(body);
    if (!result.ok) throw this.failure(result.error);
    response.append('Set-Cookie', sessionCookie(CUSTOMER_COOKIE, result.value.token));
    return result.value.customer;
  }

  @Post('logout')
  @HttpCode(204)
  @ApiCookieAuth(CUSTOMER_COOKIE)
  @ApiOperation({ summary: 'Cerrar la sesión' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.logoutCustomer.execute(readCookie(request.headers.cookie, CUSTOMER_COOKIE));
    response.append('Set-Cookie', clearCookie(CUSTOMER_COOKIE));
  }

  @Get('me')
  @ApiCookieAuth(CUSTOMER_COOKIE)
  @ApiOperation({ summary: 'Leer la cuenta de la cookie' })
  @ApiResponse({ status: 401, description: 'No hay sesión' })
  async me(@Req() request: Request): Promise<CustomerProfile> {
    const result = await this.currentCustomer.execute(
      readCookie(request.headers.cookie, CUSTOMER_COOKIE),
    );
    if (!result.ok) throw new UnauthorizedException('Inicia sesión para continuar');
    return result.value;
  }

  private failure(error: string): BadRequestException | ConflictException | UnauthorizedException {
    if (error === 'EMAIL_ALREADY_REGISTERED') {
      return new ConflictException('Este correo ya tiene cuenta. Inicia sesión para continuar');
    }
    if (error === 'INVALID_CREDENTIALS') {
      return new UnauthorizedException('Correo o clave no válidos');
    }
    if (error === 'EMAIL_INVALID') return new BadRequestException('El correo no es válido');
    return new BadRequestException('La clave debe tener entre 8 y 72 caracteres');
  }
}
