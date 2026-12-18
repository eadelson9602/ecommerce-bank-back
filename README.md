# Ecommerce Bank API

API del checkout: catálogo, carrito, correo y dirección del comprador, pago con tarjeta en sandbox y entregas. El frontend (Vue 3 + Vite) vive en el repo [`ecommerce-bank`](https://github.com/eadelson9602/ecommerce-bank). La compra no pide cuenta.

El plan de features está en [`docs/plan-de-desarrollo.md`](docs/plan-de-desarrollo.md).

## Arquitectura

El backend sigue una arquitectura hexagonal por contexto. El dominio no conoce Nest, HTTP ni la base de datos. El caso de uso depende de un puerto y el módulo lo conecta con un adaptador.

```text
src/modules/<contexto>/
  domain/             modelos, errores y puertos
  application/        casos de uso
  infrastructure/     adaptadores (persistencia, pasarela)
  presentation/http/  controladores, cuando el feature los agregue
src/common/           Result y el sobre de errores HTTP
src/knowledge/        fragmentos `*.graph.ts` y el grafo compuesto generado
src/infrastructure/health
src/prisma/           contrato Prisma 8, cliente y artefactos emitidos
src/modules/app       módulo raíz
src/bootstrap-app.ts  CORS, prefijo, validación, filtro y Swagger
```

Contextos cableados:

| Contexto     | Puerto                          | Adaptador actual                           |
| ------------ | ------------------------------- | ------------------------------------------ |
| `catalog`    | `ProductRepositoryPort`         | Prisma                                     |
| `checkout`   | `CheckoutSessionRepositoryPort` | Prisma                                     |
| `identity`   | `CustomerRepositoryPort`        | Prisma. La compra no abre sesión de cuenta |
| `payments`   | `CardGatewayPort`               | cliente HTTP de la pasarela, por entorno   |
| `deliveries` | `DeliveryRepositoryPort`        | Prisma; el cierre aprobado crea la fila    |

Los casos de uso de pago y de stock devuelven un `Result` (`ok` o `error`). El controlador traduce ese resultado a una respuesta HTTP. No construye el error a mano.

```mermaid
flowchart LR
  http[presentation/http] --> useCase[application]
  useCase --> port[domain/port]
  adapter[infrastructure] --> port
```

El prefijo de la API es `/api`. Health queda fuera de ese prefijo para poder usarlo como sonda.

### Diagramas

Los diagramas viven en [`docs/diagramas/`](docs/diagramas/). Cada uno tiene un HTML autocontenido (abre sin red) y un PNG en tema claro y oscuro.

**Infraestructura en AWS y CI/CD** ([HTML](docs/diagramas/infraestructura-aws.html)). Un solo CloudFront sirve la SPA y envía `/api/*` al ALB, que solo acepta tráfico de CloudFront. El API corre en Fargate, lee sus llaves de Secrets Manager y habla con RDS en subredes privadas. GitHub Actions publica la SPA en S3 y la imagen del API en ECR con un rol OIDC.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/infraestructura-aws-dark.png">
  <img alt="Infraestructura en AWS: CloudFront, ALB, Fargate, RDS, S3, ECR, Secrets Manager y CI/CD con GitHub Actions" src="docs/diagramas/infraestructura-aws.png">
</picture>

**Flujo de pago** ([HTML](docs/diagramas/flujo-de-pago.html)). El navegador tokeniza la tarjeta directo en la pasarela, así el número nunca llega al API. El cobro reserva stock (`HELD`) y queda `PENDING`. El webhook firmado, o el conciliador cada minuto, liquida el pago: si queda aprobado, descuenta stock y crea la entrega `ASIGNADA`. El conciliador también libera las reservas vencidas.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/flujo-de-pago-dark.png">
  <img alt="Flujo de pago: tokenización, cobro con Idempotency-Key, webhook firmado, conciliador y PostgreSQL" src="docs/diagramas/flujo-de-pago.png">
</picture>

## Cómo iniciar

Requisito: Node.js `>=22.23.4`. El proyecto es ESM.

```bash
cp .env.example .env
npm install
npm run start:dev
```

El proceso escucha en `0.0.0.0` y en el puerto de `PORT`. El ejemplo usa `3001` para no chocar con el frontend, que usa `3000`.

La base es PostgreSQL 18. El contrato vive en `src/prisma/contract.prisma`. Prisma emite `contract.json` y `contract.d.ts`; esos archivos no se editan a mano. La migración inicial está en `migrations/`.

```bash
docker compose up -d postgres
npm run db:migrate
npm run db:seed:media
```

`db:seed:media` genera WebP/AVIF desde `scripts/catalog-sources/` hacia `public/media` y actualiza el catálogo en la base. Si solo cambias datos sin regenerar fotos: `npm run db:seed`.

Para levantar API y base juntas, la imagen aplica las migraciones y luego arranca:

```bash
docker compose up --build
```

Dentro del contenedor la API usa `postgresql://ecommerce:ecommerce@postgres:5432/ecommerce`. En local, `.env.example` apunta a `localhost:5432`.

| Recurso   | URL local                           |
| --------- | ----------------------------------- |
| Liveness  | http://localhost:3001/health/live   |
| Readiness | http://localhost:3001/health        |
| Swagger   | http://localhost:3001/api/docs      |
| OpenAPI   | http://localhost:3001/api/docs-json |

Otros comandos:

```bash
npm run knowledge:sync # regenera el grafo compuesto
npm test            # unitarias
npm run test:e2e    # health de punta a punta
npm run test:cov    # cobertura. Falla si alguna métrica no supera el 80 %
npm run lint        # ESLint con arreglo
npm run lint:ci     # ESLint sin avisos
npm run format      # Prettier
npm run build
npm run start:prod  # después de build
```

El pre-commit regenera el grafo compuesto, corre Prettier y ESLint sobre lo que esté en el stage y después las pruebas unitarias. El formato es el de la API de referencia: comillas simples, punto y coma, coma final, ancho 100 y fin de línea LF.

## Despliegue en AWS

Todo corre en `us-east-1` y se describe en [`infra/`](infra/README.md): S3 + CloudFront para la SPA y las fotos, ECS Fargate + ALB para el API y RDS PostgreSQL 16. El [diagrama de infraestructura](docs/diagramas/infraestructura-aws.png) muestra cómo se conectan.

| Recurso            | URL                                                 |
| ------------------ | --------------------------------------------------- |
| Tienda (SPA)       | https://d9j4oa0m8uqzt.cloudfront.net                |
| API y Swagger      | https://d9j4oa0m8uqzt.cloudfront.net/api/docs       |
| Catálogo (humo)    | https://d9j4oa0m8uqzt.cloudfront.net/api/products   |
| Fotos del catálogo | https://d1q15i3kicin31.cloudfront.net/media/        |
| Repo API           | https://github.com/eadelson9602/ecommerce-bank-back |
| Repo SPA           | https://github.com/eadelson9602/ecommerce-bank      |

La SPA y el API comparten origen: CloudFront envía `/api/*` al ALB. Así la cookie `checkout_session` (`HttpOnly`, `Secure`, `SameSite=Lax`) viaja sin CORS. Las llaves de la pasarela viven en AWS Secrets Manager (`ecommerce-bank/api-env`), no en el repo. El webhook de la pasarela apunta a `https://d9j4oa0m8uqzt.cloudfront.net/api/webhooks/card-events`.

Acceso a AWS por SSO con el profile `administrator`:

```bash
aws sso login --profile administrator
export AWS_PROFILE=administrator
./infra/deploy.sh      # stacks + imagen amd64 en ECR + ECS
./infra/seed-ecs.sh    # siembra el catálogo desde una tarea dentro de la VPC
./infra/sync-media.sh  # fotos a S3
./infra/sync-spa.sh    # genera y publica la SPA
```

## Modelo de datos

El contrato está en `src/prisma/contract.prisma`. Los montos se guardan en centavos de COP.

| Modelo                                     | Para qué sirve                                          |
| ------------------------------------------ | ------------------------------------------------------- |
| `Product`, `Inventory`                     | Catálogo y stock (`onHand` menos `reserved`)            |
| `Customer`, `CustomerSession`              | Comprador por correo. La compra no inicia sesión        |
| `CheckoutSession`, `CheckoutLine`          | Carrito, contacto y envío                               |
| `StockReservation`, `StockReservationLine` | Reserva de 15 minutos antes del cobro                   |
| `Payment`                                  | Cobro. El token de seguimiento se guarda solo como hash |
| `Delivery`, `DeliveryLine`                 | Entrega `ASIGNADA` cuando el pago queda aprobado        |

## Tarifas

El backend recalcula el total. El cliente no envía el monto. Hay una sola cuota. Los precios del catálogo ya incluyen IVA.

| Concepto                    | Centavos |  Pesos |
| --------------------------- | -------: | -----: |
| Tarifa base, siempre        |   290000 |  2.900 |
| Envío urbano                |   990000 |  9.900 |
| Envío nacional              |  1690000 | 16.900 |
| Envío express, nunca gratis |  2490000 | 24.900 |

El urbano y el nacional salen en 0 si el subtotal de productos es de al menos 18.000.000 centavos (180.000). Un café y envío urbano quedan en 3.130.000 centavos.

## Cobertura

`npm run test:cov` exige más del 80 % y, en la práctica, falla por debajo de 81. Última corrida de esta rama, 114 pruebas:

| Métrica    | Resultado |
| ---------- | --------: |
| Sentencias |   96,52 % |
| Ramas      |   86,81 % |
| Funciones  |   97,93 % |
| Líneas     |   98,63 % |

## Documentación

Swagger público: [https://d9j4oa0m8uqzt.cloudfront.net/api/docs](https://d9j4oa0m8uqzt.cloudfront.net/api/docs). El documento OpenAPI está en `/api/docs-json`. En local: [http://localhost:3001/api/docs](http://localhost:3001/api/docs).

Las llaves de la pasarela solo viven en el entorno (variables `CARD_GATEWAY_*`). En producción están en AWS Secrets Manager.

## Decisiones de diseño

- **Reserva y cobro en un solo paso.** `POST /api/checkout-sessions/current/payments` reserva el stock y crea el cobro en estado `PENDING` dentro de una transacción de base de datos, y luego llama a la pasarela. Si la pasarela falla, libera la reserva. Con la cabecera `Idempotency-Key`, reenviar la misma petición no cobra dos veces. El estado final llega por consulta (`/api/transactions/:reference`) y por el webhook firmado.
- **Sin datos de pago en el servidor.** La tarjeta la tokeniza el navegador directamente con la pasarela. El API solo recibe el token de un solo uso y el token de aceptación; rechaza cualquier valor con forma de número de tarjeta.
- **El estado del comprador vive en el API.** Carrito, contacto y entrega se guardan en la sesión de checkout (cookie `HttpOnly`), no en `localStorage`. Así sobreviven a un refresh sin exponer datos al JavaScript de la página.
- **Cabeceras de seguridad.** El API manda HSTS, `nosniff` y `Referrer-Policy`. La SPA las recibe de CloudFront (HSTS, CSP, `X-Frame-Options`, `Permissions-Policy`, COOP), definidas en `infra/spa-cdn.yaml`.

## Consideraciones

- El contrato de la base está en Prisma 8 (`src/prisma/contract.prisma`). Catálogo, checkout, identidad y pagos persisten en PostgreSQL. `GET /health` consulta la base cuando hay `DATABASE_URL` y el proceso no está en `NODE_ENV=test`. En las pruebas unitarias responde `database: not_configured`.
- El contrato HTTP público, además de health, cubre catálogo, carrito, contacto, cotización, cobro, webhook y seguimiento. No hay rutas de registro ni de inicio de sesión.
- Las llaves de la pasarela, la firma de integridad y el secreto de eventos viven solo en variables de entorno. No se commitean. `.env` ya está en `.gitignore`.
- El número de tarjeta y el CVV no entran a esta API. El navegador tokeniza con la llave pública y el backend solo recibe el token de un solo uso.
- Cada error sale con `statusCode`, `error`, `message`, `timestamp`, `path` y `requestId`. La respuesta también manda `X-Request-Id`.
- CORS permite `http://localhost:3000` y lo que se agregue en `CORS_ALLOWED_ORIGINS`. `credentials` está activo porque la sesión de checkout irá en una cookie `HttpOnly`.
- El repositorio es de evaluación. `package.json` queda en `private` y `UNLICENSED`: no se publica en npm y el código no otorga una licencia de reutilización.
- `.agents/`, `.claude/` y `.devin/` quedan fuera de git, igual que las skills locales dentro de `.cursor/`. La regla del grafo sí se versiona en `.cursor/rules/`.
- GitHub Actions:
  - CI (`.github/workflows/ci.yml`): `npm audit`, ESLint, `test:cov`, e2e, `contract:emit`, build y verificación de la imagen Docker (sin push).
  - CD (`.github/workflows/cd.yml`): asume rol por OIDC, publica la imagen en ECR y GHCR con tags `latest` y SHA y actualiza el servicio en ECS Fargate.
  - SonarCloud (`.github/workflows/sonarcloud.yml`): solo si existen `SONAR_TOKEN` y `SONAR_ORGANIZATION`. Quality gate ≥ 80 % con `sonar.qualitygate.wait=true`.
  - Dependabot (`.github/dependabot.yml`): npm, Actions y Docker.
  - Node del CI/CD: `.nvmrc` (`22.23.4`).
  - `src/main.ts` no entra en la cobertura: solo arranca el proceso.
- Swagger queda en `/api/docs` y el documento OpenAPI en `/api/docs-json`. Las sesiones se documentan como cookies `customer_session` y `checkout_session`, ambas `HttpOnly`. El cobro documenta el header `Idempotency-Key`. El esquema de error es `ApiErrorResponseDto`.
- El runner de pruebas es Jest. `npm run test:cov` exige más del 80 % en líneas, sentencias, funciones y ramas, y escribe `coverage/lcov.info` para SonarCloud.
- La imagen Docker de runtime instala solo dependencias de producción (`npm ci --omit=dev`), corre como usuario `node` y usa `prisma` en dependencies para migrar al arrancar.
