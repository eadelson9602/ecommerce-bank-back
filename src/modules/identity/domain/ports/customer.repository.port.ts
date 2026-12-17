import type { Customer } from '../models/customer.model.js';

export interface CustomerRepositoryPort {
  findByEmail(email: string): Promise<Customer | null>;
}
