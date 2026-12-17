import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { DELIVERY_REPOSITORY } from '../../domain/deliveries.tokens.js';
import type { Delivery } from '../../domain/models/delivery.model.js';
import type { DeliveryRepositoryPort } from '../../domain/ports/delivery.repository.port.js';

@Injectable()
export class ListDeliveriesByReferenceUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepositoryPort,
  ) {}

  async execute(reference: string): Promise<Result<readonly Delivery[], never>> {
    return Result.ok(await this.deliveries.listByReference(reference));
  }
}
