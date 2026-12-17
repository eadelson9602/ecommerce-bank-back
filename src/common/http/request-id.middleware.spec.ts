import { describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';
import { requestIdMiddleware } from './request-id.middleware.js';

describe('requestIdMiddleware', () => {
  it('reutiliza el id que llega en el header', () => {
    const request = {
      header: jest.fn().mockReturnValue('  req-entrante  '),
    } as unknown as Request;
    const setHeader = jest.fn();
    const response = { setHeader } as unknown as Response;
    const next = jest.fn() as unknown as NextFunction;

    requestIdMiddleware(request, response, next);

    expect(request.id).toBe('req-entrante');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-entrante');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('genera un id cuando el header llega vacío', () => {
    const request = {
      header: jest.fn().mockReturnValue('   '),
    } as unknown as Request;
    const response = { setHeader: jest.fn() } as unknown as Response;

    requestIdMiddleware(request, response, jest.fn());

    expect(request.id).toEqual(expect.any(String));
    expect(request.id?.trim()).not.toBe('');
  });
});
