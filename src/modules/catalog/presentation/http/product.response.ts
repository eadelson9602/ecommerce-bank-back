import { ApiProperty } from '@nestjs/swagger';

export class ProductImageResponseDto {
  @ApiProperty({ example: 'http://localhost:3001/media/cafe.webp' })
  src!: string;

  @ApiProperty({ example: 'http://localhost:3001/media/cafe-480.webp 480w' })
  webpSrcSet!: string;

  @ApiProperty({ example: 'http://localhost:3001/media/cafe-480.avif 480w' })
  avifSrcSet!: string;

  @ApiProperty({ example: 1200 })
  width!: number;

  @ApiProperty({ example: 900 })
  height!: number;
}

export class ProductResponseDto {
  @ApiProperty({ example: '01900000-0000-7000-8000-000000000001' })
  id!: string;

  @ApiProperty({ example: 'Café de origen' })
  name!: string;

  @ApiProperty({ example: 'Grano tostado medio, con notas de cacao y panela.' })
  description!: string;

  @ApiProperty({ description: 'Precio en centavos de COP, IVA incluido', example: 1_850_000 })
  priceInCents!: number;

  @ApiProperty({ description: 'Unidades disponibles: existencia menos reserva', example: 10 })
  availableUnits!: number;

  @ApiProperty({ type: ProductImageResponseDto })
  image!: ProductImageResponseDto;
}
