import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';

function swaggerDecorator(): PropertyDecorator {
  return () => undefined;
}

class DocumentBuilder {
  setTitle(): this {
    return this;
  }
  setDescription(): this {
    return this;
  }
  setVersion(): this {
    return this;
  }
  build(): { openapi: string } {
    return { openapi: '3.0.0' };
  }
  addCookieAuth(): this {
    return this;
  }
  addApiKey(): this {
    return this;
  }
  addTag(): this {
    return this;
  }
}

jest.unstable_mockModule('@nestjs/swagger', () => ({
  ApiProperty: swaggerDecorator,
  ApiPropertyOptional: swaggerDecorator,
  DocumentBuilder,
  SwaggerModule: {
    createDocument: jest.fn(() => ({ paths: {} })),
    setup: jest.fn(),
  },
}));

const { ApiErrorResponseDto } = await import('./common/errors/api-error.response.js');
const { SwaggerModule } = await import('@nestjs/swagger');
const { listen, resolveAllowedOrigins, setupApp } = await import('./bootstrap-app.js');
const { securityHeadersMiddleware } = await import('./common/http/security-headers.js');

describe('bootstrap', () => {
  const previousOrigins = process.env.CORS_ALLOWED_ORIGINS;

  afterEach(() => {
    if (previousOrigins === undefined) {
      delete process.env.CORS_ALLOWED_ORIGINS;
    } else {
      process.env.CORS_ALLOWED_ORIGINS = previousOrigins;
    }
    delete process.env.PORT;
  });

  it('agrega los orígenes locales y descarta duplicados del entorno', () => {
    process.env.CORS_ALLOWED_ORIGINS = ' http://localhost:3000, https://tienda.example ';

    expect(resolveAllowedOrigins()).toEqual([
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'https://tienda.example',
    ]);
    expect(resolveAllowedOrigins()).not.toContain('https://otro.example');
  });

  it('prepara CORS, el prefijo y Swagger', () => {
    delete process.env.CORS_ALLOWED_ORIGINS;
    const app = createApp();

    setupApp(app);

    expect(app.disable).toHaveBeenCalledWith('x-powered-by');
    expect(app.set).toHaveBeenCalledWith('trust proxy', 2);
    expect(app.enableShutdownHooks).toHaveBeenCalledTimes(1);
    expect(app.use).toHaveBeenCalledWith(securityHeadersMiddleware);
    expect(app.useStaticAssets).toHaveBeenCalledWith(expect.stringContaining('public/media'), {
      prefix: '/media',
    });
    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api', {
      exclude: ['health', 'health/live'],
    });
    expect(app.enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ credentials: true, origin: resolveAllowedOrigins() }),
    );
    expect(SwaggerModule.setup).toHaveBeenCalledWith(
      'docs',
      app,
      { paths: {} },
      expect.objectContaining({
        useGlobalPrefix: true,
        jsonDocumentUrl: 'docs-json',
        customSiteTitle: 'Ecommerce Bank API',
      }),
    );
    expect(SwaggerModule.createDocument).toHaveBeenCalledWith(
      app,
      { openapi: '3.0.0' },
      {
        extraModels: [ApiErrorResponseDto],
      },
    );
  });

  it('escucha en 3000 cuando no hay puerto', async () => {
    delete process.env.PORT;
    const app = createApp();

    await listen(app);

    expect(app.listen).toHaveBeenCalledWith(3000, '0.0.0.0');
  });

  it('escucha en el puerto configurado', async () => {
    process.env.PORT = '3010';
    const app = createApp();

    await listen(app);

    expect(app.listen).toHaveBeenCalledWith(3010, '0.0.0.0');
  });
});

function createApp(): NestExpressApplication {
  return {
    disable: jest.fn(),
    set: jest.fn(),
    enableShutdownHooks: jest.fn(),
    use: jest.fn(),
    useStaticAssets: jest.fn(),
    enableCors: jest.fn(),
    setGlobalPrefix: jest.fn(),
    useGlobalPipes: jest.fn(),
    useGlobalFilters: jest.fn(),
    listen: jest.fn().mockResolvedValue(undefined),
    getUrl: jest.fn().mockResolvedValue('http://127.0.0.1:3010'),
  } as unknown as NestExpressApplication;
}
