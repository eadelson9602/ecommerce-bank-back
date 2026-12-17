import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { ShippingMethod } from '../../domain/quote.js';

export class CheckoutDeliveryDto {
  @ApiProperty({ enum: ['URBAN', 'NATIONAL', 'EXPRESS'] })
  @IsIn(['URBAN', 'NATIONAL', 'EXPRESS'])
  shippingMethod!: ShippingMethod;

  @ApiProperty({ example: 'Calle 10 # 20-30' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  addressLine!: string;

  @ApiProperty({ example: 'Bogotá' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Cundinamarca' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  region!: string;
}
