# Ecommerce Bank API

API del checkout: catálogo, carrito, correo y dirección del comprador, pago con tarjeta en sandbox y entregas. El frontend vive en el repo `ecommerce-bank`. La compra no pide cuenta.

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
| `deliveries` | `DeliveryRepositoryPort`        | memoria; el cierre aprobado crea la fila   |

Los casos de uso de pago y de stock devuelven un `Result` (`ok` o `error`). El controlador traduce ese resultado a una respuesta HTTP. No construye el error a mano.

```mermaid
flowchart LR
  http[presentation/http] --> useCase[application]
  useCase --> port[domain/port]
  adapter[infrastructure] --> port
```

El prefijo de la API es `/api`. Health queda fuera de ese prefijo para poder usarlo como sonda.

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

## Documentación y despliegue

Swagger local: [http://localhost:3001/api/docs](http://localhost:3001/api/docs). OpenAPI: [http://localhost:3001/api/docs-json](http://localhost:3001/api/docs-json).

La tienda local es [http://localhost:3000](http://localhost:3000). Los dos repos están en disco y todavía no tienen remoto. No hay URL pública de la app ni de la API. El despliegue con HTTPS queda pendiente: hace falta publicar los repos, y esta pasada no crea commits.

Las llaves privadas de la pasarela solo viven en el entorno (`CARD_GATEWAY_BASE_URL`, `CARD_GATEWAY_PUBLIC_KEY`, `CARD_GATEWAY_PRIVATE_KEY`, `CARD_GATEWAY_INTEGRITY_SECRET`, `CARD_GATEWAY_EVENTS_SECRET`). El navegador solo recibe la llave pública.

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
  - CD (`.github/workflows/cd.yml`): publica la imagen en `ghcr.io/<org>/<repo>` con tags `latest` y SHA.
  - SonarCloud (`.github/workflows/sonarcloud.yml`): solo si existen `SONAR_TOKEN` y `SONAR_ORGANIZATION`. Quality gate ≥ 80 % con `sonar.qualitygate.wait=true`.
  - Dependabot (`.github/dependabot.yml`): npm, Actions y Docker.
  - Node del CI/CD: `.nvmrc` (`22.23.4`).
  - `src/main.ts` no entra en la cobertura: solo arranca el proceso.
- Swagger queda en `/api/docs` y el documento OpenAPI en `/api/docs-json`. Las sesiones se documentan como cookies `customer_session` y `checkout_session`, ambas `HttpOnly`. El cobro documenta el header `Idempotency-Key`. El esquema de error es `ApiErrorResponseDto`.
- El runner de pruebas es Jest. `npm run test:cov` exige más del 80 % en líneas, sentencias, funciones y ramas, y escribe `coverage/lcov.info` para SonarCloud.
- La imagen Docker de runtime instala solo dependencias de producción (`npm ci --omit=dev`), corre como usuario `node` y usa `prisma` en dependencies para migrar al arrancar.
