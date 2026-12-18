import { describe, expect, it, jest } from '@jest/globals';
import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { HttpExceptionFilter } from './http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  it('responde el sobre de error con el request id', () => {
    const { filter, json, setHeader, status, response } = createHost();

    filter.catch(
      new NotFoundException('Producto no encontrado'),
      hostOf(response, {
        id: 'req-1',
        method: 'GET',
        url: '/api/products/9',
        originalUrl: '/api/products/9',
      }),
    );

    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-1');
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'NOT_FOUND',
        message: 'Producto no encontrado',
        path: '/api/products/9',
        requestId: 'req-1',
      }),
    );
  });

  it('incluye el detalle cuando la validación devuelve varios mensajes', () => {
    const { filter, json, response } = createHost();

    filter.catch(
      new BadRequestException(['correo inválido', 'falta la dirección']),
      hostOf(response, { id: 'req-2', originalUrl: '/api/checkout-sessions' }),
    );

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        details: ['correo inválido', 'falta la dirección'],
        requestId: 'req-2',
      }),
    );
  });

  it('acepta un mensaje de texto y un estado sin nombre conocido', () => {
    const { filter, json, response } = createHost();

    filter.catch(new HttpException('texto', 499), hostOf(response));

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 499,
        error: 'HTTP_ERROR',
        message: 'texto',
      }),
    );
  });

  it('usa el mensaje de la excepción cuando el cuerpo no trae message', () => {
    const { filter, json, response } = createHost();

    filter.catch(new HttpException({ error: 'Bad Request' }, 400), hostOf(response));

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: 'Http Exception',
      }),
    );
  });

  it('oculta el detalle de un error desconocido en producción', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const { filter, json, response } = createHost();

    try {
      filter.catch('fallo', hostOf(response, { url: '/api/payments' }));
    } finally {
      process.env.NODE_ENV = previous;
    }

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Error interno',
        path: '/api/payments',
      }),
    );
    const payload = json.mock.calls[0]?.[0] as { stack?: string };
    expect(payload.stack).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('at ');
  });

  it('registra el error interno fuera de producción', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    const { filter, json, response } = createHost();

    try {
      filter.catch(new Error('base caída'), hostOf(response));
    } finally {
      process.env.NODE_ENV = previous;
    }

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'base caída',
      }),
    );
  });
});

function createHost() {
  const filter = new HttpExceptionFilter();
  const json = jest.fn();
  const setHeader = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const response = { setHeader, status } as unknown as Response;
  return { filter, json, setHeader, status, response };
}

function hostOf(response: Response, request: Partial<Request> = {}): ArgumentsHost {
  return {
    switchToHttp: () => ({
      getRequest: () =>
        ({
          method: 'POST',
          url: '/api/orders',
          ...request,
        }) as Request,
      getResponse: () => response,
    }),
  } as ArgumentsHost;
}
