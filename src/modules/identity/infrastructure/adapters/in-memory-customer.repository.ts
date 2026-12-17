import { Injectable } from '@nestjs/common';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';

@Injectable()
export class InMemoryCustomerRepository implements CustomerRepositoryPort {
  findByEmail(_email: string): Promise<Customer | null> {
    return Promise.resolve(null);
  }
}
