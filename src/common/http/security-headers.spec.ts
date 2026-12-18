import { describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';
import { securityHeadersMiddleware } from './security-headers.js';

describe('securityHeadersMiddleware', () => {
  it('envía los headers de endurecimiento', () => {
    const setHeader = jest.fn();
    const next = jest.fn() as unknown as NextFunction;

    securityHeadersMiddleware({} as Request, { setHeader } as unknown as Response, next);

    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
    expect(setHeader).toHaveBeenCalledWith('Referrer-Policy', 'no-referrer');
    expect(setHeader).toHaveBeenCalledWith(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
    expect(setHeader).toHaveBeenCalledWith('Content-Security-Policy', "frame-ancestors 'self'");
    expect(setHeader).toHaveBeenCalledWith(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});
