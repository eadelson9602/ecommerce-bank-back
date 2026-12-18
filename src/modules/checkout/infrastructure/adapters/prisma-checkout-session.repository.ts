import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import { CHECKOUT_DATABASE } from '../../domain/checkout.tokens.js';
import type {
  CheckoutContact,
  CheckoutLineError,
  CheckoutSession,
} from '../../domain/models/checkout-session.model.js';
import type { ShippingMethod } from '../../domain/quote.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import {
  emptyCheckoutSession,
  toCheckoutSession,
  type CheckoutSessionRecord,
} from './checkout-session.mapper.js';

interface LineQuery {
  where(query: Record<string, string>): {
    first(): Promise<{ id: unknown } | null>;
    update(data: { quantity: number }): Promise<unknown>;
    delete(): Promise<unknown>;
  };
  create(data: { sessionId: string; productId: string; quantity: number }): Promise<unknown>;
}

export interface QueryChain {
  include(relation: string, refine?: (child: QueryChain) => unknown): QueryChain;
  first(query: { id: string }): Promise<CheckoutSessionRecord | null>;
  create(data: Record<string, never>): Promise<{ id: unknown }>;
  where(query: { id: string }): {
    update(data: Record<string, string | null>): Promise<unknown>;
  };
}

export interface CheckoutDatabase {
  orm: {
    public: {
      CheckoutSession: QueryChain;
      CheckoutLine: LineQuery;
      Product: QueryChain;
    };
  };
}

@Injectable()
export class PrismaCheckoutSessionRepository implements CheckoutSessionRepositoryPort {
  private readonly client: CheckoutDatabase;

  constructor(@Optional() @Inject(CHECKOUT_DATABASE) client?: CheckoutDatabase) {
    this.client = client ?? (db as unknown as CheckoutDatabase);
  }

  async create(): Promise<CheckoutSession> {
    this.ready();
    const created = await this.client.orm.public.CheckoutSession.create({});
    return emptyCheckoutSession(String(created.id));
  }

  async findById(id: string): Promise<CheckoutSession | null> {
    this.ready();
    const row = await this.load(id);
    if (!row) return null;
    return toCheckoutSession(row, this.assetBase());
  }

  async upsertLine(
    sessionId: string,
    productId: string,
    quantity: number,
  ): Promise<CheckoutSession | CheckoutLineError> {
    const session = await this.load(sessionId);
    if (!session) return 'CHECKOUT_NOT_FOUND';
    const product = await this.client.orm.public.Product.include('inventory').first({
      id: productId,
    });
    if (!product) return 'PRODUCT_NOT_FOUND';
    if (!hasAvailableStock(product, quantity)) return 'OUT_OF_STOCK';
    const current = await this.client.orm.public.CheckoutLine.where({
      sessionId,
      productId,
    }).first();
    if (current) {
      await this.client.orm.public.CheckoutLine.where({ id: String(current.id) }).update({
        quantity,
      });
    } else {
      await this.client.orm.public.CheckoutLine.create({ sessionId, productId, quantity });
    }
    return this.reload(sessionId);
  }

  async updateLine(
    sessionId: string,
    productId: string,
    quantity: number,
  ): Promise<CheckoutSession | CheckoutLineError> {
    this.ready();
    const current = await this.client.orm.public.CheckoutLine.where({
      sessionId,
      productId,
    }).first();
    if (!current) return 'LINE_NOT_FOUND';
    const product = await this.client.orm.public.Product.include('inventory').first({
      id: productId,
    });
    if (!product) return 'PRODUCT_NOT_FOUND';
    if (!hasAvailableStock(product, quantity)) return 'OUT_OF_STOCK';
    await this.client.orm.public.CheckoutLine.where({ id: String(current.id) }).update({
      quantity,
    });
    return this.reload(sessionId);
  }

  async removeLine(
    sessionId: string,
    productId: string,
  ): Promise<CheckoutSession | CheckoutLineError> {
    this.ready();
    const current = await this.client.orm.public.CheckoutLine.where({
      sessionId,
      productId,
    }).first();
    if (!current) return 'LINE_NOT_FOUND';
    await this.client.orm.public.CheckoutLine.where({ id: String(current.id) }).delete();
    return this.reload(sessionId);
  }

  async saveContact(
    sessionId: string,
    contact: CheckoutContact,
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'> {
    return this.patch(sessionId, contact);
  }

  saveDelivery(
    sessionId: string,
    delivery: {
      addressLine: string;
      city: string;
      region: string;
      shippingMethod: ShippingMethod;
    },
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'> {
    return this.patch(sessionId, delivery);
  }

  async linkCustomer(
    sessionId: string,
    customerId: string,
    email: string,
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'> {
    return this.patch(sessionId, { customerId, guestEmail: email });
  }

  private async patch(
    sessionId: string,
    data: Record<string, string | null>,
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'> {
    const current = await this.load(sessionId);
    if (!current) return 'CHECKOUT_NOT_FOUND';
    await this.client.orm.public.CheckoutSession.where({ id: sessionId }).update(data);
    return this.reload(sessionId);
  }

  private async reload(sessionId: string): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'> {
    const row = await this.load(sessionId);
    if (!row) return 'CHECKOUT_NOT_FOUND';
    return toCheckoutSession(row, this.assetBase());
  }

  private load(id: string): Promise<CheckoutSessionRecord | null> {
    this.ready();
    return this.client.orm.public.CheckoutSession.include('lines', (lines) =>
      lines.include('product', (product) => product.include('inventory')),
    ).first({ id });
  }

  private ready(): void {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  }

  private assetBase(): string {
    return (process.env.ASSET_BASE_URL ?? 'http://localhost:3001').replace(/\/$/, '');
  }
}

function hasAvailableStock(
  product: { lines?: unknown; inventory?: { onHand: number; reserved: number } | null },
  quantity: number,
): boolean {
  const onHand = product.inventory?.onHand ?? 0;
  const reserved = product.inventory?.reserved ?? 0;
  return onHand - reserved >= quantity;
}
