# Plan de desarrollo por features

Checkout de un producto con catálogo, carrito, pago con tarjeta en sandbox y actualización de stock.

Repos:

- Frontend: `ecommerce-bank` (Nuxt en modo SPA, Vue 3, Vite, Vuex 4).
- Backend: `ecommerce-bank-back` (NestJS, arquitectura hexagonal, PostgreSQL).

El primer commit de `main` es la base. Cada feature sale de ese `main` actualizado, entra por pull request y se fusiona antes de abrir el siguiente. El corte de cobertura global se cierra en el último feature.

## Convenciones

- El nombre de la pasarela no aparece en el repositorio, el README ni los paquetes. La integración se llama `card-gateway`. Las llaves viven solo en variables de entorno.
- Backend por contexto, igual que los módulos de `qinspecting_api_nest`: `src/modules/<contexto>/{domain,application,infrastructure,presentation}`. El núcleo común vive en `src/common` y el health en `src/infrastructure/health`. El controlador, en `presentation/http`, solo orquesta. Las rutas usan sustantivos en plural y `kebab-case`. Todo body entra por un DTO con validación. Swagger en español. El prefijo global es `/api`. Health queda fuera de ese prefijo.
- Errores con formato único (`statusCode`, `error`, `message`, `timestamp`, `path`, `requestId`).
- Los casos de uso de stock y pago devuelven un `Result`. El controlador lo traduce a excepciones HTTP.
- Frontend con `ssr: false`. Módulos Vuex: `catalog`, `checkout` y `session`. Sin persistir el estado en el navegador.
- El runner del API es Jest. `npm run test:cov` falla si líneas, sentencias, funciones o ramas no superan el 80 %.
- Idioma de la UI: español e inglés. Español por defecto.

## Grafo de conocimiento

Cada fragmento del dominio vive en `src/knowledge/**/*.graph.ts` y exporta `knowledgeGraph`. El grafo compuesto se genera: `src/knowledge/knowledge-graph.index.ts` importa todos los fragmentos y `docs/grafo-de-conocimiento.md` lo dibuja. No se editan a mano.

Al agregar, renombrar o borrar un fragmento, `npm run knowledge:sync` regenera esos dos archivos. El pre-commit lo ejecuta y los incluye en el commit. Las pruebas fallan si el índice deja fuera un fragmento o si el documento no coincide con el grafo compuesto. La regla está en `.cursor/rules/grafo-de-conocimiento.mdc`.

## Flujo de git

`main` es la única rama de integración. No hay una rama `develop` de por medio.

1. Actualizar `main`.
2. Crear la rama del feature desde ese `main`.
3. Implementar solo ese feature, con API, pantalla y pruebas.
4. Abrir el pull request hacia `main`.
5. Fusionar el pull request.
6. Repetir desde el paso 1 para el feature siguiente.

El feature siguiente no se abre encima de una rama que todavía no está en `main`. El orden es F1…F9, luego F10 (checkout invitado) y F11 (CI/CD Actions).

| Feature | Rama                                 |
| ------- | ------------------------------------ |
| F1      | `feature/f1-fundacion`               |
| F2      | `feature/f2-catalogo`                |
| F3      | `feature/f3-carrito-sesion`          |
| F4      | `feature/f4-identidad`               |
| F5      | `feature/f5-entrega-tarjeta-resumen` |
| F6      | `feature/f6-reserva-cobro`           |
| F7      | `feature/f7-cierre-pago`             |
| F8      | `feature/f8-cobertura-owasp`         |
| F9      | `feature/f9-calidad-deploy`          |
| F10     | `feature/f10-checkout-invitado-*`    |
| F11     | `feature/f11-ci-cd-actions`          |

Cada commit sigue Conventional Commits: `tipo: descripción`. La descripción va en español, en minúscula y sin punto final. Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci` y `build`. El mensaje no lleva coautor ni firma de herramienta. El hook `commit-msg` rechaza lo que no cumpla el formato y elimina la línea `Co-authored-by: Grok Build` si aparece. El hook `pre-commit` regenera el grafo compuesto si hay un fragmento nuevo, formatea lo que va al commit, exige que cada función tenga como máximo 100 líneas de código y corre las pruebas unitarias. Si una función pasa de 100 líneas, se parte en funciones más pequeñas antes de commitear.

## Decisiones de negocio

- Catálogo sembrado. Varios productos. Cantidad de 1 a 10 por línea. Un solo cobro por carrito.
- Precios en COP, IVA incluido. El backend recalcula el total. El monto a la pasarela va en centavos y a una sola cuota.
- Tarifa base: $2.900 COP, siempre.
- Envío urbano: $9.900. Nacional: $16.900. Express: $24.900.
- Envío gratis en urbano o nacional si el subtotal de productos es mayor o igual a $180.000. Express nunca es gratis.
- Inventario con `on_hand` y `reserved`. Disponible = `on_hand - reserved`.
- La reserva ocurre antes de cobrar, en una transacción de base de datos, con bloqueo de filas ordenado por id de producto. Si falta stock en alguna línea, se revierte todo y no se llama a la pasarela.
- La reserva dura 15 minutos. No se libera mientras el cobro siga en `PENDING`.
- `APPROVED` descuenta `on_hand` y `reserved`, y crea la entrega en estado `ASIGNADA`.
- `DECLINED`, `ERROR` o `VOIDED` solo liberan la reserva. No hay entrega.
- Cliente invitado, registro en el checkout, o login si el correo ya existe.
- Tarjeta: Luhn y marca Visa o Mastercard. El número y el CVV se tokenizan en el navegador con la llave pública. El API solo recibe el token de un solo uso.
- 3DS con iframe (`srcdoc`) y logo de autenticación cuando la pasarela lo pide. El cierre del pago no depende de que la pestaña siga abierta: webhook, reconciliador y página de seguimiento.
- Imágenes del seed en AVIF y WebP, anchos 480, 768 y 1200, publicadas en S3 + CloudFront. Preload solo de la imagen principal de la ficha.

## Orden

```mermaid
flowchart LR
  F1[F1 Fundacion] --> F2[F2 Catalogo]
  F2 --> F3[F3 Carrito y sesion]
  F3 --> F4[F4 Identidad]
  F3 --> F5[F5 Entrega tarjeta y resumen]
  F4 --> F5
  F5 --> F6[F6 Reserva y cobro]
  F6 --> F7[F7 Cierre del pago]
  F7 --> F8[F8 Cobertura OWASP]
  F8 --> F9[F9 Calidad y deploy]
```

## F1. Fundación

Deja los dos repos listos para colgar features.

- API: health (`/health/live`, `/health`), `requestId`, filtro de errores, ValidationPipe, Swagger y Jest.
- Web: SPA, Vuex con `catalog`, `checkout` y `session` vacíos, vue-i18n en español e inglés.
- PostgreSQL en Docker Compose, CI y `.env.example` sin secretos.

**Listo cuando** el health responde y el shell bilingüe abre en un viewport de móvil.

## F2. Catálogo

El usuario ve qué puede comprar y cuántas unidades hay.

- Tablas `products` e `inventory` (`on_hand`, `reserved`). Seed de varios productos.
- El seed genera las variantes de imagen con ancho y alto. En local se sirven con el mismo `srcset` que después tendrá el CDN.
- `GET /products` y `GET /products/:id`.
- Listado y ficha, mobile first. Preload solo de la imagen principal. El resto con carga diferida.
- Vuex reutiliza el catálogo si la carga tiene menos de 30 segundos.

**Listo cuando** cada producto muestra descripción, precio, stock disponible y foto sin saltos de layout.

## F3. Carrito y sesión

El avance sobrevive a un refresh.

- `checkout_sessions` y líneas, identificadas por una cookie `HttpOnly`, `Secure` y `SameSite=Lax`.
- `POST /checkout-sessions`, `GET /checkout-sessions/current` y alta, cambio y baja de líneas.
- Cantidad de 1 a 10 por producto. El backend rechaza lo que quede fuera.
- Al refrescar, Vuex vuelve a pedir la sesión y rearma el carrito.

**Listo cuando** un invitado arma un carrito de varios productos, refresca y lo encuentra igual.

## F4. Comprador

La compra sigue con correo y dirección. No hay registro, inicio de sesión ni clave.

- `PUT /checkout-sessions/current/contact` guarda el correo y la dirección en la sesión de checkout.
- Un correo nuevo y uno ya guardado continúan igual. El checkout no pide una cuenta.
- El seguimiento de un pago usa la cookie de checkout o el enlace con token. No depende de una sesión de usuario.

**Listo cuando** cualquier correo con dirección válida llega al envío y al pago.

## F5. Entrega, tarjeta y resumen

Cubre las pantallas de datos de pago y de resumen.

- Dirección y modalidad de envío, con las tarifas de la sección de decisiones.
- `PUT /checkout-sessions/current/delivery` y `GET /checkout-sessions/current/quote`.
- Modal de tarjeta con Luhn y marca. Esos datos solo viven en memoria del formulario.
- Resumen en backdrop: subtotal, tarifa base, envío y total, más la aceptación del reglamento.
- `GET /payments/acceptance` proxea el token de aceptación. La llave privada no sale del backend.
- El refresh restaura paso, carrito y dirección. Los campos de tarjeta quedan vacíos.

**Listo cuando** el resumen coincide con las tarifas y, al refrescar, no queda ningún dato de tarjeta en el store ni en las peticiones hacia el API.

## F6. Reserva y cobro

Cubre el pago mientras la persona se queda en la página.

- `POST /checkout-sessions/current/payments` con `Idempotency-Key`.
- Si alguna línea no tiene stock, responde 409 y no cobra. Si alcanza, sube `reserved` y crea la transacción interna en `PENDING`.
- El navegador tokeniza con la llave pública de sandbox. El backend crea el cobro a una cuota, firma la integridad y activa 3DS.
- Vuex consulta `GET /transactions/:reference` cada 2–3 segundos. Si hay desafío, se muestra el iframe y el logo de autenticación.
- Pantalla de resultado para aprobado, rechazado y error.

**Listo cuando** dos pagos simultáneos sobre la última unidad dejan un solo `PENDING`, y el segundo recibe 409 sin llamar a la pasarela.

## F7. Cierre del pago

El resultado queda cerrado aunque cierren el navegador.

- `POST /webhooks/card-events` verifica la firma y corre el mismo caso de uso que el polling.
- Un reconciliador, cada minuto, consulta los `PENDING` que el webhook no cerró.
- `APPROVED`: baja `on_hand` y `reserved`, marca la reserva capturada y crea la entrega `ASIGNADA` con las líneas comprometidas.
- `DECLINED`, `ERROR` o `VOIDED`: solo libera la reserva.
- La transición es condicional, de `PENDING` al estado final, para que webhook y polling no descuenten dos veces.
- Antes del desafío se muestra la referencia y el enlace de seguimiento. La cookie de checkout dura 7 días.
- `GET /orders/:reference` exige el token opaco o la cookie de checkout de esa compra.
- Al volver, si sigue pendiente, la página reanuda el polling.

**Listo cuando** se cierra el navegador durante el desafío y, al regresar por la cookie o por el enlace, se ve el estado final con el stock ya actualizado.

## F8. Cobertura OWASP

Cubre el OWASP Top 10 en las superficies de este checkout. Cada regla sale con una prueba. La compra no pide cuenta: el correo y la dirección viajan en la sesión de checkout.

- A01 Control de acceso roto. `GET /orders/:reference` y la sesión de checkout solo responden al dueño, por la cookie de esa sesión o por el token de seguimiento. Otra cookie o el token de otro pedido responden 401 o 403, sin líneas, correo ni dirección.
- A02 Fallos criptográficos. El PAN, el CVV y el token de un solo uso no se escriben en la base ni en los logs. La cookie de checkout sale `HttpOnly`, `Secure` y `SameSite=Lax`.
- A03 Inyección. Todo cuerpo pasa por el ValidationPipe con lista blanca. Un campo de más responde 400 y no se persiste. Las consultas salen por Prisma, con parámetros.
- A04 Diseño inseguro. Repetir el cobro con la misma `Idempotency-Key` no abre una segunda transacción. Sin stock, la respuesta es 409 y no hay llamada a la pasarela.
- A05 Configuración de seguridad. El API envía `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security` y `Content-Security-Policy` con `frame-ancestors 'self'`, porque el desafío 3DS va en un iframe `srcdoc` del mismo origen. CORS solo acepta los orígenes de la lista. En producción, un error no controlado responde «Error interno», sin stack.
- A06 Componentes vulnerables. El CI de los dos repos corre `npm audit` y falla si el árbol de producción tiene una vulnerabilidad alta o crítica.
- A07 Fallos de identificación y autenticación. Hay límite de peticiones en el cobro y en el seguimiento. La única llave que llega al navegador es la pública de la pasarela.
- A08 Fallos de integridad. Un webhook con firma inválida no cambia el stock. El cliente de la pasarela solo llama a la URL base configurada en el entorno.
- A09 Fallos de registro y monitoreo. Cada error responde con `X-Request-Id`. Una prueba de cobro con un token de prueba comprueba que ese token, un PAN y un CVV no aparecen en el log.
- A10 SSRF. El reconciliador y el seguimiento no hacen fetch a una URL enviada por el cliente.

**Listo cuando** esas pruebas corren en CI y consultar un pedido con un token ajeno no devuelve datos del comprador.

## F9. Calidad y despliegue

Cierra la rúbrica.

- Cobertura de Jest por encima del 80 % en frontend y backend, con el resultado pegado en el README.
- README con modelo de datos, reglas de tarifas, enlace de Swagger o colección de Postman, y enlaces del deploy.
- SPA y API en AWS, servidas por HTTPS, de modo que los headers de F8 apliquen en el ambiente público. Imágenes del seed en S3 + CloudFront. El webhook apunta a la URL pública. Las llaves privadas solo en el entorno.

Infra en `infra/` (CloudFormation): SPA y media en S3 + CloudFront, API en ECS Fargate + ALB, RDS PostgreSQL 16. CloudFront de la SPA sirve `/api/*` en el mismo origen.

**Listo cuando** el README tiene los enlaces del repo, de la documentación del API y de la app desplegada, y un pago de sandbox mueve el stock en ese ambiente.

## F11. Preparación CI/CD (GitHub Actions)

Deja los pipelines listos antes del deploy público.

- Frontend: CI con lint, cobertura, audit y build; CD genera el artefacto estático `spa-public` (`nuxt generate`).
- Backend: CI con lint, cobertura, e2e, build y build Docker; CD publica la imagen en GHCR.
- Dependabot en ambos repos. Node fijado con `.nvmrc`.
- Variables documentadas: `NUXT_PUBLIC_API_BASE` (front) y `DATABASE_URL` / `CARD_GATEWAY_*` / `CORS_ALLOWED_ORIGINS` (API en el host).

**Listo cuando** al subir el repo a GitHub los workflows CI/CD aparecen en Actions y el CD produce artefacto o imagen sin pasos manuales de build local.

## Rúbrica

| Feature             | Qué suma                                                               |
| ------------------- | ---------------------------------------------------------------------- |
| F1, F9              | README                                                                 |
| F2, F5              | Imágenes rápidas y UI dentro de los límites. Bonos de CSS y responsive |
| F5, F6, F7          | Checkout completo                                                      |
| F2 a F7             | API                                                                    |
| Todas, cierre en F9 | Cobertura mayor al 80 %                                                |
| F9                  | Deploy                                                                 |
| F6, F7              | Bono de arquitectura hexagonal y ROP en stock y pago                   |
| F8                  | Bono de OWASP, HTTPS y headers                                         |
