import type { Product } from '../models/product.model.js';

export interface ProductRepositoryPort {
  list(): Promise<readonly Product[]>;
  findById(id: string): Promise<Product | null>;
}
