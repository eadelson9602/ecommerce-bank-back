import { ApiProperty } from '@nestjs/swagger';

export class LivenessResponse {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';
}

export class ReadinessChecks {
  @ApiProperty({ enum: ['not_configured', 'up'], example: 'up' })
  database!: 'not_configured' | 'up';
}

export class ReadinessResponse {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';

  @ApiProperty({ type: ReadinessChecks })
  checks!: ReadinessChecks;
}
