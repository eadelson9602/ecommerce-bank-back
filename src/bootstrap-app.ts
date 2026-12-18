import { join } from 'node:path';
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createCsrfOriginMiddleware } from './common/http/csrf-origin.middleware.js';
import { HttpExceptionFilter } from './common/http/http-exception.filter.js';
import { requestIdMiddleware } from './common/http/request-id.middleware.js';
import { securityHeadersMiddleware } from './common/http/security-headers.js';
import { setupSwagger } from './infrastructure/swagger/swagger.js';

const LOCAL_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

export function resolveAllowedOrigins(): string[] {
  const raw = process.env.CORS_ALLOWED_ORIGINS ?? '';
  const fromEnv = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return [...new Set([...LOCAL_ORIGINS, ...fromEnv])];
}

export function setupApp(app: INestApplication): void {
  const expressApp = app as NestExpressApplication & {
    disable?: (setting: string) => void;
    set?: (setting: string, val: unknown) => void;
  };
  expressApp.disable?.('x-powered-by');
  expressApp.set?.('trust proxy', 2);
  serveMedia(app);
  app.enableShutdownHooks();
  app.use(requestIdMiddleware);
  app.use(securityHeadersMiddleware);
  app.use(createCsrfOriginMiddleware(resolveAllowedOrigins));
  app.enableCors({
    origin: resolveAllowedOrigins(),
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Origin',
      'Content-Type',
      'Accept',
      'Authorization',
      'X-Request-Id',
      'Idempotency-Key',
    ],
    credentials: true,
  });
  app.setGlobalPrefix('api', { exclude: ['health', 'health/live'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  setupSwagger(app);
}

export function serveMedia(app: INestApplication): void {
  const expressApp = app as NestExpressApplication;
  expressApp.useStaticAssets(join(process.cwd(), 'public', 'media'), { prefix: '/media' });
}

export async function listen(app: INestApplication): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  const logger = new Logger('Bootstrap');
  logger.log(`API: ${await app.getUrl()}/api`);
  logger.log(`Swagger: ${await app.getUrl()}/api/docs`);
  logger.log(`Health: ${await app.getUrl()}/health/live`);
}
