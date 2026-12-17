import { Module } from '@nestjs/common';
import { GetProductUseCase } from './application/use-cases/get-product.use-case.js';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case.js';
import { PRODUCT_REPOSITORY } from './domain/catalog.tokens.js';
import { PrismaProductRepository } from './infrastructure/adapters/prisma-product.repository.js';
import { ProductsController } from './presentation/http/products.controller.js';

@Module({
  controllers: [ProductsController],
  providers: [
    PrismaProductRepository,
    ListProductsUseCase,
    GetProductUseCase,
    { provide: PRODUCT_REPOSITORY, useExisting: PrismaProductRepository },
  ],
  exports: [ListProductsUseCase, GetProductUseCase, PRODUCT_REPOSITORY],
})
export class CatalogModule {}
