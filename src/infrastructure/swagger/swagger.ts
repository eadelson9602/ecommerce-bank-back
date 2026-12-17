import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../common/errors/api-error.response.js';

export const CHECKOUT_SESSION_COOKIE = 'checkout_session';
export const CUSTOMER_SESSION_COOKIE = 'customer_session';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Ecommerce Bank API')
    .setDescription(
      'Catálogo, checkout, identidad, pago con tarjeta en sandbox y entregas. ' +
        'El número de tarjeta y el CVV no forman parte de este contrato. ' +
        'Los errores usan el esquema ApiErrorResponseDto.',
    )
    .setVersion('0.1.0')
    .addCookieAuth(
      CUSTOMER_SESSION_COOKIE,
      {
        type: 'apiKey',
        in: 'cookie',
        description: 'Sesión del cliente autenticado. Cookie HttpOnly.',
      },
      CUSTOMER_SESSION_COOKIE,
    )
    .addCookieAuth(
      CHECKOUT_SESSION_COOKIE,
      {
        type: 'apiKey',
        in: 'cookie',
        description: 'Sesión de checkout. Cookie HttpOnly, SameSite=Lax, 7 días.',
      },
      CHECKOUT_SESSION_COOKIE,
    )
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: 'Idempotency-Key',
        description: 'Evita cobrar dos veces el mismo carrito.',
      },
      'idempotency-key',
    )
    .addTag('health', 'Sondas del proceso')
    .addTag('products', 'Catálogo')
    .addTag('checkout-sessions', 'Carrito y checkout')
    .addTag('auth', 'Identidad del cliente')
    .addTag('payments', 'Cobro con tarjeta')
    .addTag('deliveries', 'Entregas')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    extraModels: [ApiErrorResponseDto],
  });

  SwaggerModule.setup('docs', app, document, {
    useGlobalPrefix: true,
    jsonDocumentUrl: 'docs-json',
    customSiteTitle: 'Ecommerce Bank API',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'list',
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });
}
