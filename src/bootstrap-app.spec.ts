import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { ApiErrorResponseDto } from './common/errors/api-error.response.js';
import { listen, resolveAllowedOrigins, setupApp } from './bootstrap-app.js';

vi.mock('@nestjs/swagger', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nestjs/swagger')>();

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

  return {
    ...actual,
    DocumentBuilder,
    SwaggerModule: {
      createDocument: vi.fn(() => ({ paths: {} })),
      setup: vi.fn(),
    },
  };
});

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
  });

  it('prepara CORS, el prefijo y Swagger', () => {
    delete process.env.CORS_ALLOWED_ORIGINS;
    const app = createApp();

    setupApp(app);

    expect(app.enableShutdownHooks).toHaveBeenCalledOnce();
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

  it('escucha en el puerto configurado', async () => {
    process.env.PORT = '3010';
    const app = createApp();

    await listen(app);

    expect(app.listen).toHaveBeenCalledWith(3010, '0.0.0.0');
  });
});

function createApp(): NestExpressApplication {
  return {
    enableShutdownHooks: vi.fn(),
    use: vi.fn(),
    enableCors: vi.fn(),
    setGlobalPrefix: vi.fn(),
    useGlobalPipes: vi.fn(),
    useGlobalFilters: vi.fn(),
    listen: vi.fn().mockResolvedValue(undefined),
    getUrl: vi.fn().mockResolvedValue('http://127.0.0.1:3010'),
  } as unknown as NestExpressApplication;
}
