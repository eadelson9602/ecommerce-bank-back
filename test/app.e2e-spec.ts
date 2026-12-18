import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { setupApp } from '../src/bootstrap-app.js';
import { AppModule } from './../src/modules/app/app.module.js';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
  });

  it('GET /health/live responde ok', () => {
    return request(app.getHttpServer()).get('/health/live').expect(200).expect({ status: 'ok' });
  });

  it('GET /api/docs-json publica el contrato OpenAPI', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const document = readOpenApi(response.text);

    expect(document.info.title).toBe('Ecommerce Bank API');
    expect(document.paths['/health/live']?.get).toBeDefined();
    expect(document.paths['/health']?.get).toBeDefined();
    expect(document.components.securitySchemes).toMatchObject({
      customer_session: { type: 'apiKey', in: 'cookie' },
      checkout_session: { type: 'apiKey', in: 'cookie' },
      'idempotency-key': { type: 'apiKey', in: 'header', name: 'Idempotency-Key' },
    });
    expect(document.components.schemas.ApiErrorResponseDto).toMatchObject({
      type: 'object',
    });
    expect(document.tags.map((tag) => tag.name)).toEqual(
      expect.arrayContaining([
        'health',
        'products',
        'checkout-sessions',
        'auth',
        'payments',
        'deliveries',
      ]),
    );
  });

  it('GET /api/docs sirve la interfaz de Swagger', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs').expect(200);

    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('id="swagger-ui"');
    expect(response.text).toContain('Ecommerce Bank API');
  });

  afterEach(async () => {
    await app.close();
  });
});

interface OpenApiDocument {
  info: { title: string };
  paths: Record<string, { get?: unknown }>;
  components: {
    securitySchemes: Record<string, { type: string; in: string; name?: string }>;
    schemas: Record<string, { type?: string }>;
  };
  tags: { name: string }[];
}

function readOpenApi(payload: string): OpenApiDocument {
  const parsed: unknown = parseJson(payload);
  if (!isOpenApiDocument(parsed)) {
    throw new Error('El documento OpenAPI no tiene la forma esperada');
  }
  return parsed;
}

function parseJson(payload: string): unknown {
  return JSON.parse(payload) as unknown;
}

function isOpenApiDocument(value: unknown): value is OpenApiDocument {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  const info = record.info;
  const paths = record.paths;
  const components = record.components;
  const tags = record.tags;
  return (
    typeof info === 'object' &&
    info !== null &&
    typeof paths === 'object' &&
    paths !== null &&
    typeof components === 'object' &&
    components !== null &&
    Array.isArray(tags)
  );
}
