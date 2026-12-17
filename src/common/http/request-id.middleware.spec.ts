import type { NextFunction, Request, Response } from 'express';
import { requestIdMiddleware } from './request-id.middleware.js';

describe('requestIdMiddleware', () => {
  it('reutiliza el id que llega en el header', () => {
    const request = {
      header: vi.fn().mockReturnValue('  req-entrante  '),
    } as unknown as Request;
    const setHeader = vi.fn();
    const response = { setHeader } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;

    requestIdMiddleware(request, response, next);

    expect(request.id).toBe('req-entrante');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-entrante');
    expect(next).toHaveBeenCalledOnce();
  });

  it('genera un id cuando el header llega vacío', () => {
    const request = {
      header: vi.fn().mockReturnValue('   '),
    } as unknown as Request;
    const response = { setHeader: vi.fn() } as unknown as Response;

    requestIdMiddleware(request, response, vi.fn());

    expect(request.id).toEqual(expect.any(String));
    expect(request.id?.trim()).not.toBe('');
  });
});
