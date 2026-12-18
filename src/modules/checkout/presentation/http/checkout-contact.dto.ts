import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class CheckoutContactDto {
  @ApiProperty({ example: 'ada@example.com' })
  @IsEmail()
  email!: string;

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
