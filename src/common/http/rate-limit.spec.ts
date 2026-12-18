import { describe, expect, it, afterEach } from '@jest/globals';
import { HttpException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard.js';
import {
  allowRequest,
  clientKey,
  resetRateLimit,
  sweepExpired,
  trackedKeyCount,
} from './rate-limit.js';

describe('límite de peticiones', () => {
  afterEach(() => {
    resetRateLimit();
    delete process.env.RATE_LIMIT_MAX;
  });

  it('separa el cupo por dirección y ruta', () => {
    const key = clientKey('203.0.113.8', '/api/auth/login');
    expect(allowRequest(key, 2, 60_000, 1_000)).toBe(true);
    expect(allowRequest(key, 2, 60_000, 1_100)).toBe(true);
    expect(allowRequest(key, 2, 60_000, 1_200)).toBe(false);
    expect(allowRequest(clientKey('203.0.113.8', '/api/auth/register'), 2, 60_000, 1_200)).toBe(
      true,
    );
    expect(allowRequest(key, 2, 60_000, 61_200)).toBe(true);
    expect(clientKey(undefined, '/api/auth/login')).toBe('desconocido:/api/auth/login');
    expect(clientKey('   ', '/api/auth/login')).toBe('desconocido:/api/auth/login');
  });

  it('responde 429 en login cuando se agota el cupo', () => {
    process.env.RATE_LIMIT_MAX = '1';
    const guard = new RateLimitGuard();
    const context = httpContext('/api/auth/login');

    expect(guard.canActivate(context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow(HttpException);
    expect(() => guard.canActivate(httpContext('/api/orders/ref-1'))).not.toThrow();
  });

  it('poda claves expiradas para acotar la memoria del proceso', () => {
    for (let i = 0; i < 260; i += 1) {
      allowRequest(`198.51.100.${i}:/api/orders/ref`, 5, 60_000, 1_000);
    }
    expect(trackedKeyCount()).toBe(260);
    allowRequest('203.0.113.9:/api/orders/ref', 5, 60_000, 70_000);
    expect(trackedKeyCount()).toBe(1);
    sweepExpired(60_000, 75_000);
    expect(trackedKeyCount()).toBe(1);
  });
});

function httpContext(path: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ ip: '203.0.113.8', path }),
    }),
  } as ExecutionContext;
}
