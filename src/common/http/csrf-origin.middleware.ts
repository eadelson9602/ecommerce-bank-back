import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createCsrfOriginMiddleware(resolveOrigins: () => readonly string[]) {
  return function csrfOriginMiddleware(
    request: Request,
    _response: Response,
    next: NextFunction,
  ): void {
    if (!MUTATING_METHODS.has(request.method.toUpperCase())) return next();
    if (request.path.startsWith('/api/webhooks/') || request.path.startsWith('/webhooks/')) {
      return next();
    }
    if (!request.headers.cookie) return next();

    const allowed = new Set(resolveOrigins().map((item) => item.toLowerCase()));
    const origin = headerText(request.headers.origin);
    if (origin) {
      if (isSameHost(origin, request) || allowed.has(origin.toLowerCase())) return next();
      return next(new ForbiddenException('Origen cruzado no permitido'));
    }

    const fetchSite = headerText(request.headers['sec-fetch-site']).toLowerCase();
    if (fetchSite === 'cross-site') {
      return next(new ForbiddenException('Solicitud entre sitios bloqueada'));
    }
    next();
  };
}

function isSameHost(origin: string, request: Request): boolean {
  const host = headerText(request.headers.host).toLowerCase();
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

function headerText(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}
