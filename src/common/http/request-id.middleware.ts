import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export function requestIdMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const header = request.header('x-request-id');
  const requestId = header?.trim() ? header.trim() : randomUUID();
  request.id = requestId;
  response.setHeader('X-Request-Id', requestId);
  next();
}
