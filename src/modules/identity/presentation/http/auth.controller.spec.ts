import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { CurrentCustomerUseCase } from '../../application/use-cases/current-customer.use-case.js';
import { LoginCustomerUseCase } from '../../application/use-cases/login-customer.use-case.js';
import { LogoutCustomerUseCase } from '../../application/use-cases/logout-customer.use-case.js';
import { RegisterCustomerUseCase } from '../../application/use-cases/register-customer.use-case.js';
import { AuthController } from './auth.controller.js';

const profile = { id: 'c1', email: 'ada@example.com' };
const opened = { ok: true as const, value: { token: 'token-claro', customer: profile } };

describe('AuthController', () => {
  it('abre la cuenta, rechaza el correo repetido y cierra la sesión', async () => {
    const response = { append: jest.fn() } as unknown as Response;
    const created = await controller({
      register: () => Promise.resolve(opened),
      login: () => Promise.resolve(opened),
      current: () => Promise.resolve({ ok: true as const, value: profile }),
    });

    await expect(created.register(credentials(), response)).resolves.toEqual(profile);
    await expect(created.login(credentials(), response)).resolves.toEqual(profile);
    await expect(created.me(cookieRequest())).resolves.toEqual(profile);
    await created.logout(cookieRequest(), response);
    expect(response.append).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining('Max-Age=0'),
    );

    const taken = await controller({
      register: () => Promise.resolve({ ok: false as const, error: 'EMAIL_ALREADY_REGISTERED' }),
    });
    await expect(taken.register(credentials(), response)).rejects.toBeInstanceOf(ConflictException);
  });

  it('traduce clave, correo y sesión ausente', async () => {
    const response = { append: jest.fn() } as unknown as Response;
    const invalid = await controller({
      register: () => Promise.resolve({ ok: false as const, error: 'EMAIL_INVALID' }),
      login: () => Promise.resolve({ ok: false as const, error: 'INVALID_CREDENTIALS' }),
      current: () => Promise.resolve({ ok: false as const, error: 'UNAUTHENTICATED' }),
    });
    await expect(invalid.register(credentials(), response)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(invalid.login(credentials(), response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(invalid.me({ headers: {} } as Request)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const password = await controller({
      register: () => Promise.resolve({ ok: false as const, error: 'PASSWORD_INVALID' }),
      login: () => Promise.resolve({ ok: false as const, error: 'PASSWORD_INVALID' }),
    });
    await expect(password.register(credentials(), response)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(password.login(credentials(), response)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

function credentials() {
  return { email: 'ada@example.com', password: 'clave-segura' };
}

function cookieRequest(): Request {
  return { headers: { cookie: 'customer_session=token-claro' } } as Request;
}

async function controller(handlers: {
  register?: RegisterCustomerUseCase['execute'];
  login?: LoginCustomerUseCase['execute'];
  current?: CurrentCustomerUseCase['execute'];
}): Promise<AuthController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      { provide: RegisterCustomerUseCase, useValue: { execute: handlers.register } },
      { provide: LoginCustomerUseCase, useValue: { execute: handlers.login } },
      { provide: LogoutCustomerUseCase, useValue: { execute: () => Promise.resolve() } },
      { provide: CurrentCustomerUseCase, useValue: { execute: handlers.current } },
    ],
  }).compile();
  return moduleRef.get(AuthController);
}
