import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { setupApp } from '../src/bootstrap-app.js';
import { resetRateLimit } from '../src/common/http/rate-limit.js';
import { AppModule } from '../src/modules/app/app.module.js';
import { PRODUCT_REPOSITORY } from '../src/modules/catalog/domain/catalog.tokens.js';
import type { Product } from '../src/modules/catalog/domain/models/product.model.js';
import type { ProductRepositoryPort } from '../src/modules/catalog/domain/ports/product.repository.port.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../src/modules/checkout/domain/checkout.tokens.js';
import type { CheckoutSession } from '../src/modules/checkout/domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../src/modules/checkout/domain/ports/checkout-session.repository.port.js';
import { DELIVERY_REPOSITORY } from '../src/modules/deliveries/domain/deliveries.tokens.js';
import type { Delivery } from '../src/modules/deliveries/domain/models/delivery.model.js';
import type { DeliveryRepositoryPort } from '../src/modules/deliveries/domain/ports/delivery.repository.port.js';
import { CUSTOMER_REPOSITORY } from '../src/modules/identity/domain/identity.tokens.js';
import type { CustomerRepositoryPort } from '../src/modules/identity/domain/ports/customer.repository.port.js';
import { cardEventChecksum } from '../src/modules/payments/domain/event-signature.js';
import { CARD_GATEWAY, CHARGE_REPOSITORY } from '../src/modules/payments/domain/payments.tokens.js';
import type { CardGatewayPort } from '../src/modules/payments/domain/ports/card-gateway.port.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
  TrackedPayment,
} from '../src/modules/payments/domain/ports/charge.repository.port.js';
import { hashTrackingToken } from '../src/modules/payments/domain/tracking-token.js';

const PRODUCT_ID = '01950000-0000-7000-8000-000000000001';
const EVENT_SECRET = 'test_events_secret_e2e';

describe('Flujo completo de checkout (e2e)', () => {
  let app: INestApplication<App>;
  const previousSecret = process.env.CARD_GATEWAY_EVENTS_SECRET;

  beforeEach(async () => {
    process.env.CARD_GATEWAY_EVENTS_SECRET = EVENT_SECRET;
    resetRateLimit();
    app = await createTestApp();
  });

  afterEach(async () => {
    if (previousSecret === undefined) delete process.env.CARD_GATEWAY_EVENTS_SECRET;
    else process.env.CARD_GATEWAY_EVENTS_SECRET = previousSecret;
    await app.close();
  });

  it('completa catálogo, carrito, cliente, pago, webhook, entrega y controles OWASP', async () => {
    const server = app.getHttpServer();
    const cookie = await prepareCheckout(server);
    const { reference, trackingToken } = await payAndVerifyPending(server, cookie);

    await sendSignedWebhook(server, reference, 'APPROVED');

    const updatedProduct = await request(server).get(`/api/products/${PRODUCT_ID}`).expect(200);
    expect(updatedProduct.body).toMatchObject({ availableUnits: 3 });

    const tracked = await request(server)
      .get(`/api/orders/${reference}?token=${trackingToken}`)
      .expect(200);
    expect(tracked.body).toMatchObject({
      reference,
      status: 'APPROVED',
      delivery: { status: 'ASIGNADA', city: 'Bogotá' },
    });

    const deliveries = await request(server)
      .get(`/api/deliveries/${reference}?token=${trackingToken}`)
      .expect(200);
    expect(deliveries.body).toEqual([
      expect.objectContaining({
        reference,
        status: 'ASIGNADA',
        lines: [{ productId: PRODUCT_ID, quantity: 2 }],
      }),
    ]);
  });
});

async function createTestApp(): Promise<INestApplication<App>> {
  const store = createInMemoryStore();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PRODUCT_REPOSITORY)
    .useValue(store.products)
    .overrideProvider(CHECKOUT_SESSION_REPOSITORY)
    .useValue(store.sessions)
    .overrideProvider(CUSTOMER_REPOSITORY)
    .useValue(store.customers)
    .overrideProvider(CHARGE_REPOSITORY)
    .useValue(store.charges)
    .overrideProvider(DELIVERY_REPOSITORY)
    .useValue(store.deliveries)
    .overrideProvider(CARD_GATEWAY)
    .useValue(store.gateway)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
  setupApp(app);
  await app.init();
  return app;
}

async function prepareCheckout(server: App): Promise<string> {
  const catalogRes = await request(server).get(`/api/products/${PRODUCT_ID}`).expect(200);
  expect(catalogRes.headers['x-powered-by']).toBeUndefined();
  expect(catalogRes.headers['x-frame-options']).toBe('DENY');
  expect(catalogRes.body).toMatchObject({ id: PRODUCT_ID, availableUnits: 5 });

  const opened = await request(server).post('/api/checkout-sessions').expect(201);
  const cookie = opened.headers['set-cookie']?.[0]?.split(';')[0] ?? '';

  await request(server)
    .post('/api/checkout-sessions/current/lines')
    .set('Cookie', cookie)
    .set('Origin', 'https://sitio-malicioso.example')
    .send({ productId: PRODUCT_ID, quantity: 1 })
    .expect(403);

  await request(server)
    .post('/api/checkout-sessions/current/lines')
    .set('Cookie', cookie)
    .send({ productId: PRODUCT_ID, quantity: 9 })
    .expect(409);

  await request(server)
    .post('/api/checkout-sessions/current/lines')
    .set('Cookie', cookie)
    .send({ productId: PRODUCT_ID, quantity: 2 })
    .expect(201);

  await request(server)
    .put('/api/checkout-sessions/current/contact')
    .set('Cookie', cookie)
    .send({
      email: 'Ada@Example.com',
      addressLine: 'Calle 10 # 20-30',
      city: 'Bogotá',
      region: 'Cundinamarca',
    })
    .expect(200);

  const customer = await request(server)
    .get('/api/customers/current')
    .set('Cookie', cookie)
    .expect(200);
  expect(customer.body).toMatchObject({ email: 'ada@example.com', id: 'cust-1' });

  const quote = await request(server)
    .put('/api/checkout-sessions/current/delivery')
    .set('Cookie', cookie)
    .send({
      addressLine: 'Calle 10 # 20-30',
      city: 'Bogotá',
      region: 'Cundinamarca',
      shippingMethod: 'URBAN',
    })
    .expect(200);
  expect(quote.body).toMatchObject({ baseFeeInCents: 290_000, shippingInCents: 990_000 });
  return cookie;
}

async function payAndVerifyPending(
  server: App,
  cookie: string,
): Promise<{ reference: string; trackingToken: string }> {
  const paid = await request(server)
    .post('/api/checkout-sessions/current/payments')
    .set('Cookie', cookie)
    .set('Idempotency-Key', 'idem-e2e-12345')
    .send({ cardToken: 'tok_sandbox_1', acceptanceToken: 'acc_sandbox_1' })
    .expect(200);
  const { reference, trackingToken } = paid.body as { reference: string; trackingToken: string };
  expect(paid.body).toMatchObject({ status: 'PENDING' });

  const latest = await request(server)
    .get('/api/checkout-sessions/current/payment')
    .set('Cookie', cookie)
    .expect(200);
  expect(latest.body).toMatchObject({
    payment: { reference, status: 'PENDING', productId: PRODUCT_ID },
  });
  return { reference, trackingToken };
}

async function sendSignedWebhook(
  server: App,
  reference: string,
  status: 'APPROVED',
): Promise<void> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const checksum = cardEventChecksum([reference, status], timestamp, EVENT_SECRET);
  await request(server)
    .post('/api/webhooks/card-events')
    .send({
      event: 'transaction.updated',
      timestamp: Number(timestamp),
      data: { transaction: { reference, status } },
      signature: {
        properties: ['transaction.reference', 'transaction.status'],
        checksum,
      },
    })
    .expect(200);
}

interface StoreState {
  onHand: number;
  reserved: number;
  session: CheckoutSession;
  storedPayment: (TrackedPayment & { idempotencyKey: string }) | null;
  assignedDeliveries: Delivery[];
}

function createInMemoryStore() {
  const state: StoreState = {
    onHand: 5,
    reserved: 0,
    session: {
      id: 'sess-1',
      lines: [],
      productSubtotalInCents: 0,
      guestEmail: null,
      addressLine: null,
      city: null,
      region: null,
      customerId: null,
      shippingMethod: null,
    },
    storedPayment: null,
    assignedDeliveries: [],
  };

  const toProduct = (): Product => ({
    id: PRODUCT_ID,
    name: 'Café de origen',
    description: 'Tostión media',
    priceInCents: 1_850_000,
    availableUnits: state.onHand - state.reserved,
    image: {
      src: 'http://localhost:3001/media/cafe.webp',
      webpSrcSet: 'http://localhost:3001/media/cafe.webp 768w',
      avifSrcSet: 'http://localhost:3001/media/cafe.avif 768w',
      width: 800,
      height: 1000,
    },
  });

  return {
    products: {
      list: () => Promise.resolve([toProduct()]),
      findById: (id) => Promise.resolve(id === PRODUCT_ID ? toProduct() : null),
    } satisfies ProductRepositoryPort,
    sessions: buildSessionPort(state, toProduct),
    customers: buildCustomerPort(),
    charges: buildChargePort(state),
    deliveries: {
      listByReference: (ref) =>
        Promise.resolve(state.assignedDeliveries.filter((item) => item.reference === ref)),
    } satisfies DeliveryRepositoryPort,
    gateway: {
      isConfigured: () => true,
      getAcceptanceToken: () => Promise.resolve('acc_sandbox_1'),
      createCharge: (input) =>
        Promise.resolve({ id: 'gw-e2e-1', reference: input.reference, status: 'PENDING' }),
      findTransaction: (id) =>
        Promise.resolve({ id, reference: state.storedPayment?.reference ?? '', status: 'PENDING' }),
    } satisfies CardGatewayPort,
  };
}

function buildCustomerPort(): CustomerRepositoryPort {
  return {
    findByEmail: () => Promise.resolve(null),
    findById: () => Promise.resolve(null),
    create: ({ email }) => Promise.resolve({ id: 'cust-1', email, passwordHash: '' }),
    upsertGuest: (email) => Promise.resolve({ id: 'cust-1', email, passwordHash: '' }),
    remove: () => Promise.resolve(),
  };
}

function buildSessionPort(
  state: StoreState,
  toProduct: () => Product,
): CheckoutSessionRepositoryPort {
  return {
    create: () => Promise.resolve(state.session),
    findById: (id) => Promise.resolve(id === state.session.id ? state.session : null),
    upsertLine: (_id, productId, quantity) => {
      if (productId !== PRODUCT_ID) return Promise.resolve('PRODUCT_NOT_FOUND');
      if (state.onHand - state.reserved < quantity) return Promise.resolve('OUT_OF_STOCK');
      const item = toProduct();
      state.session = {
        ...state.session,
        lines: [
          {
            productId,
            name: item.name,
            unitPriceInCents: item.priceInCents,
            quantity,
            availableUnits: item.availableUnits,
            image: item.image,
          },
        ],
        productSubtotalInCents: item.priceInCents * quantity,
      };
      return Promise.resolve(state.session);
    },
    updateLine: () => Promise.resolve(state.session),
    removeLine: () => Promise.resolve(state.session),
    saveContact: (_id, contact) => {
      state.session = {
        ...state.session,
        ...contact,
        customerId: contact.customerId ?? state.session.customerId,
      };
      return Promise.resolve(state.session);
    },
    linkCustomer: (_id, customerId, guestEmail) => {
      state.session = { ...state.session, customerId, guestEmail };
      return Promise.resolve(state.session);
    },
    saveDelivery: (_id, delivery) => {
      state.session = { ...state.session, ...delivery };
      return Promise.resolve(state.session);
    },
  };
}

function buildChargePort(state: StoreState): ChargeRepositoryPort {
  return {
    findByIdempotencyKey: (key) =>
      Promise.resolve(state.storedPayment?.idempotencyKey === key ? state.storedPayment : null),
    findByReference: (ref, sid) =>
      Promise.resolve(
        state.storedPayment?.reference === ref && state.storedPayment.sessionId === sid
          ? state.storedPayment
          : null,
      ),
    findLatestBySession: (sid) =>
      Promise.resolve(
        state.storedPayment?.sessionId === sid
          ? { ...state.storedPayment, productId: PRODUCT_ID }
          : null,
      ),
    reserve: (input) => {
      const qty = input.lines.reduce((sum, l) => sum + l.quantity, 0);
      if (state.onHand - state.reserved < qty) return Promise.resolve('OUT_OF_STOCK');
      state.reserved += qty;
      const rawToken = 'tok_track_e2e';
      state.storedPayment = {
        reference: input.reference,
        idempotencyKey: input.idempotencyKey,
        sessionId: input.sessionId,
        status: 'PENDING',
        amountInCents: input.amountInCents,
        gatewayTransactionId: null,
        trackingToken: rawToken,
        trackingTokenHash: hashTrackingToken(rawToken),
      };
      return Promise.resolve(state.storedPayment);
    },
    attach: (_ref, gwId) => {
      if (state.storedPayment) {
        state.storedPayment = { ...state.storedPayment, gatewayTransactionId: gwId };
      }
      return Promise.resolve();
    },
    release: () => Promise.resolve(),
    settle: (ref, status) => {
      if (!state.storedPayment || state.storedPayment.reference !== ref) {
        return Promise.resolve('NOT_FOUND');
      }
      if (state.storedPayment.status === 'PENDING' && status === 'APPROVED') {
        const qty = state.session.lines.reduce((sum, l) => sum + l.quantity, 0);
        state.onHand -= qty;
        state.reserved = 0;
        state.assignedDeliveries.push({
          id: 'deliv-1',
          reference: ref,
          status: 'ASIGNADA',
          addressLine: state.session.addressLine,
          city: state.session.city,
          region: state.session.region,
          shippingMethod: state.session.shippingMethod,
          lines: state.session.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        });
        state.session = { ...state.session, lines: [], productSubtotalInCents: 0 };
        state.storedPayment = { ...state.storedPayment, status };
      }
      return Promise.resolve(state.storedPayment as CheckoutPayment);
    },
    listPending: () => Promise.resolve([]),
    listForCustomer: () => Promise.resolve(state.storedPayment ? [state.storedPayment] : []),
    findTracked: (ref) =>
      Promise.resolve(state.storedPayment?.reference === ref ? state.storedPayment : null),
  };
}
