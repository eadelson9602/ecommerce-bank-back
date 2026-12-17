import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import { CATALOG_DATABASE } from '../../domain/catalog.tokens.js';
import type { Product } from '../../domain/models/product.model.js';
import type { ProductRepositoryPort } from '../../domain/ports/product.repository.port.js';
import { toCatalogProduct, type ProductRecord } from './catalog-product.mapper.js';

interface CatalogProducts {
  include(relation: 'inventory'): CatalogProducts;
  orderBy(order: (product: { name: { asc(): unknown } }) => unknown): CatalogProducts;
  all(): Promise<readonly ProductRecord[]>;
  first(query: { id: string }): Promise<ProductRecord | null>;
}

export interface CatalogDatabase {
  orm: { public: { Product: CatalogProducts } };
}

@Injectable()
export class PrismaProductRepository implements ProductRepositoryPort {
  private readonly client: CatalogDatabase;

  constructor(@Optional() @Inject(CATALOG_DATABASE) client?: CatalogDatabase) {
    this.client = client ?? (db as unknown as CatalogDatabase);
  }

  async list(): Promise<readonly Product[]> {
    this.ready();
    const rows = await this.client.orm.public.Product.include('inventory').orderBy(byName).all();
    return rows.map((row) => toCatalogProduct(row, this.assetBase()));
  }

  async findById(id: string): Promise<Product | null> {
    this.ready();
    const row = await this.client.orm.public.Product.include('inventory').first({ id });
    if (!row) return null;
    return toCatalogProduct(row, this.assetBase());
  }

  private ready(): void {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  }

  private assetBase(): string {
    return (process.env.ASSET_BASE_URL ?? 'http://localhost:3001').replace(/\/$/, '');
  }
}

function byName(product: { name: { asc(): unknown } }): unknown {
  return product.name.asc();
}
