import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { allowRequest, clientKey } from './rate-limit.js';

const WINDOW_MS = 60_000;

@Injectable()
export class RateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const limit = Number(process.env.RATE_LIMIT_MAX ?? 40);
    const allowed = allowRequest(clientKey(request.ip, request.path), limit, WINDOW_MS);
    if (allowed) return true;
    throw new HttpException('Demasiadas solicitudes', HttpStatus.TOO_MANY_REQUESTS);
  }
}
