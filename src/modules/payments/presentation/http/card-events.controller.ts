import { Controller, HttpCode, Post, Req, UnauthorizedException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ReceiveCardEventUseCase } from '../../application/use-cases/receive-card-event.use-case.js';

type RawRequest = Request & { rawBody?: Buffer };

@ApiTags('payments')
@Controller('webhooks')
export class CardEventsController {
  constructor(private readonly events: ReceiveCardEventUseCase) {}

  @Post('card-events')
  @HttpCode(200)
  @ApiOperation({ summary: 'Recibir el cierre firmado de un cobro' })
  async receive(@Req() request: RawRequest): Promise<{ received: true }> {
    const result = await this.events.execute(parse(request.rawBody));
    if (!result.ok) throw new UnauthorizedException('La firma del evento no es válida');
    return result.value;
  }
}

function parse(raw: Buffer | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw.toString('utf8')) as unknown;
  } catch {
    return null;
  }
}
