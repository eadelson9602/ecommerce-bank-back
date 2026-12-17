import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  timestamp: string;
  path: string;
  requestId?: string;
  details?: unknown;
}

export class ApiErrorResponseDto implements ApiErrorResponse {
  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({ example: 'NOT_FOUND' })
  error!: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Producto no encontrado',
  })
  message!: string | string[];

  @ApiProperty({ example: '2026-12-16T21:00:00.000Z' })
  timestamp!: string;

  @ApiProperty({ example: '/api/products/1' })
  path!: string;

  @ApiPropertyOptional({ example: '6f1c2b4e-1d3a-4f0b-9c2d-0a1b2c3d4e5f' })
  requestId?: string;

  @ApiPropertyOptional({
    description: 'Detalle de validación cuando el cuerpo no cumple el DTO',
  })
  details?: unknown;
}
