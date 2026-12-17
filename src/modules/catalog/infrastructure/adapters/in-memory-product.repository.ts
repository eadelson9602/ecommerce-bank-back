import { Injectable } from '@nestjs/common';
import type { Product } from '../../domain/models/product.model.js';
import type { ProductRepositoryPort } from '../../domain/ports/product.repository.port.js';

@Injectable()
export class InMemoryProductRepository implements ProductRepositoryPort {
  list(): Promise<readonly Product[]> {
    return Promise.resolve([]);
  }
}
