import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetPaymentAcceptanceUseCase } from '../../application/use-cases/get-payment-acceptance.use-case.js';
import type { PaymentAcceptance } from '../../application/use-cases/get-payment-acceptance.use-case.js';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly acceptance: GetPaymentAcceptanceUseCase) {}

  @Get('acceptance')
  @ApiOperation({ summary: 'Obtener el token de aceptación del reglamento' })
  async getAcceptance(): Promise<PaymentAcceptance> {
    const result = await this.acceptance.execute();
    if (!result.ok) {
      throw new ServiceUnavailableException('La pasarela no está configurada');
    }
    return result.value;
  }
}
