import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChargeCheckoutDto {
  @ApiProperty({ description: 'Token de un solo uso emitido por la pasarela' })
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  cardToken!: string;

  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(500)
  acceptanceToken!: string;
}
