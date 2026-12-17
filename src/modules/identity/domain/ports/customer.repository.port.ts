import type { Customer } from '../models/customer.model.js';

export interface CustomerRepositoryPort {
  findByEmail(email: string): Promise<Customer | null>;
  findById(id: string): Promise<Customer | null>;
  create(input: {
    email: string;
    passwordHash: string;
  }): Promise<Customer | 'EMAIL_ALREADY_REGISTERED'>;
  remove(id: string): Promise<void>;
}
