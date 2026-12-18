import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { PRODUCT_REPOSITORY } from '../../domain/catalog.tokens.js';
import type { Product } from '../../domain/models/product.model.js';
import type { ProductRepositoryPort } from '../../domain/ports/product.repository.port.js';

@Injectable()
export class GetProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly products: ProductRepositoryPort,
  ) {}

  async execute(id: string): Promise<Result<Product, 'not-found'>> {
    const product = await this.products.findById(id);
    if (!product) return Result.fail('not-found');
    return Result.ok(product);
  }
}
