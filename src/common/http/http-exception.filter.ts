import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '../errors/api-error.response.js';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const requestId = request.id;
    if (requestId) {
      response.setHeader('X-Request-Id', requestId);
    }

    const body = this.toResponse(exception, request, requestId);
    if (body.statusCode >= 500) {
      this.logger.error(
        `[${request.method} ${request.url}] ${body.message.toString()} requestId=${requestId ?? '-'}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(body.statusCode).json(body);
  }

  private toResponse(
    exception: unknown,
    request: Request,
    requestId: string | undefined,
  ): ApiErrorResponse {
    const timestamp = new Date().toISOString();
    const path = request.originalUrl ?? request.url;

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const raw = exception.getResponse();
      const { message, details } = this.readHttpBody(raw, exception.message);
      return {
        statusCode,
        error: HttpStatus[statusCode] ?? 'HTTP_ERROR',
        message,
        timestamp,
        path,
        ...(requestId ? { requestId } : {}),
        ...(details === undefined ? {} : { details }),
      };
    }

    const message =
      process.env.NODE_ENV === 'production'
        ? 'Error interno'
        : exception instanceof Error
          ? exception.message
          : 'Error interno';

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'INTERNAL_SERVER_ERROR',
      message,
      timestamp,
      path,
      ...(requestId ? { requestId } : {}),
    };
  }

  private readHttpBody(
    raw: string | object,
    fallback: string,
  ): { message: string | string[]; details?: unknown } {
    if (typeof raw === 'string') {
      return { message: raw };
    }

    const body = raw as { message?: string | string[]; error?: string };
    const message = body.message ?? fallback;
    const details = Array.isArray(body.message) ? body.message : undefined;
    return details ? { message, details } : { message };
  }
}
