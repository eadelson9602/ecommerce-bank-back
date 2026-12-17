import { Module } from '@nestjs/common';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case.js';
import { PRODUCT_REPOSITORY } from './domain/catalog.tokens.js';
import { InMemoryProductRepository } from './infrastructure/adapters/in-memory-product.repository.js';

@Module({
  providers: [
    InMemoryProductRepository,
    ListProductsUseCase,
    { provide: PRODUCT_REPOSITORY, useExisting: InMemoryProductRepository },
  ],
  exports: [ListProductsUseCase, PRODUCT_REPOSITORY],
})
export class CatalogModule {}
