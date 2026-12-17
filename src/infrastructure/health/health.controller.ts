import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { db } from '../../prisma/db.js';
import { LivenessResponse, ReadinessResponse } from './health.response.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get('live')
  @ApiOperation({ summary: 'Comprueba que el proceso está vivo' })
  @ApiOkResponse({ description: 'El proceso responde', type: LivenessResponse })
  live(): LivenessResponse {
    return { status: 'ok' };
  }

  @Get()
  @ApiOperation({ summary: 'Comprueba que el proceso puede recibir tráfico' })
  @ApiOkResponse({
    description: 'El proceso está listo y la base responde',
    type: ReadinessResponse,
  })
  async ready(): Promise<ReadinessResponse> {
    if (process.env.NODE_ENV === 'test' || !process.env.DATABASE_URL) {
      return { status: 'ok', checks: { database: 'not_configured' } };
    }

    await db.connect({ url: process.env.DATABASE_URL });
    return { status: 'ok', checks: { database: 'up' } };
  }
}
