import { Controller, Get, NotFoundException, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetProductUseCase } from '../../application/use-cases/get-product.use-case.js';
import { ListProductsUseCase } from '../../application/use-cases/list-products.use-case.js';
import type { Product } from '../../domain/models/product.model.js';
import { ProductResponseDto } from './product.response.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar los productos del catálogo' })
  @ApiResponse({
    status: 200,
    description: 'Catálogo con stock disponible',
    type: ProductResponseDto,
    isArray: true,
  })
  async list(): Promise<readonly Product[]> {
    const result = await this.listProducts.execute();
    if (!result.ok) return [];
    return result.value;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un producto del catálogo' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Producto encontrado', type: ProductResponseDto })
  @ApiResponse({ status: 400, description: 'El id no es un UUID' })
  @ApiResponse({ status: 404, description: 'Producto no encontrado' })
  async findOne(@Param('id', new ParseUUIDPipe({ version: '7' })) id: string): Promise<Product> {
    return publishedProduct(await this.getProduct.execute(id));
  }
}

function publishedProduct(result: Awaited<ReturnType<GetProductUseCase['execute']>>): Product {
  if (!result.ok) throw new NotFoundException('Producto no encontrado');
  return result.value;
}
