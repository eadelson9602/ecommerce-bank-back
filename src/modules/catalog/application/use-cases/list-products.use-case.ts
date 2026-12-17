import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { PRODUCT_REPOSITORY } from '../../domain/catalog.tokens.js';
import type { Product } from '../../domain/models/product.model.js';
import type { ProductRepositoryPort } from '../../domain/ports/product.repository.port.js';

@Injectable()
export class ListProductsUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly products: ProductRepositoryPort,
  ) {}

  async execute(): Promise<Result<readonly Product[], never>> {
    return Result.ok(await this.products.list());
  }
}
