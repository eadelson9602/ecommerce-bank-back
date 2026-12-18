import { Inject, Injectable, Optional } from '@nestjs/common';
import { db } from '../../../../prisma/db.js';
import { IDENTITY_DATABASE } from '../../domain/identity.tokens.js';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';

interface CustomerRow {
  id: unknown;
  email: string;
  passwordHash: string;
}

interface SessionRow {
  customerId: unknown;
  expiresAt: Date | string;
}

interface RowQuery<T> {
  first(): Promise<T | null>;
  delete(): Promise<unknown>;
}

export interface IdentityDatabase {
  orm: {
    public: {
      Customer: {
        create(data: { email: string; passwordHash: string }): Promise<CustomerRow>;
        where(query: { email?: string; id?: string }): RowQuery<CustomerRow>;
      };
      CustomerSession: {
        create(data: { tokenHash: string; customerId: string; expiresAt: Date }): Promise<unknown>;
        where(query: { tokenHash: string }): RowQuery<SessionRow>;
      };
    };
  };
}

@Injectable()
export class PrismaCustomerRepository
  implements CustomerRepositoryPort, CustomerSessionRepositoryPort
{
  private readonly client: IdentityDatabase;

  constructor(@Optional() @Inject(IDENTITY_DATABASE) client?: IdentityDatabase) {
    this.client = client ?? db;
  }

  findByEmail(email: string): Promise<Customer | null> {
    return this.one({ email });
  }

  findById(id: string): Promise<Customer | null> {
    return this.one({ id });
  }

  async create(input: {
    email: string;
    passwordHash: string;
  }): Promise<Customer | 'EMAIL_ALREADY_REGISTERED'> {
    this.ready();
    try {
      return toCustomer(await this.client.orm.public.Customer.create(input));
    } catch (error) {
      if (isUnique(error)) return 'EMAIL_ALREADY_REGISTERED';
      throw error;
    }
  }

  async upsertGuest(email: string): Promise<Customer> {
    const existing = await this.findByEmail(email);
    if (existing) return existing;
    const created = await this.create({ email, passwordHash: '' });
    if (created !== 'EMAIL_ALREADY_REGISTERED') return created;
    const raced = await this.findByEmail(email);
    if (!raced) throw new Error('No se pudo registrar el cliente');
    return raced;
  }

  async remove(id: string): Promise<void> {
    this.ready();
    await this.client.orm.public.Customer.where({ id }).delete();
  }

  async save(input: { tokenHash: string; customerId: string; expiresAt: Date }): Promise<void> {
    this.ready();
    await this.client.orm.public.CustomerSession.create(input);
  }

  async findCustomerId(tokenHash: string, now: Date): Promise<string | null> {
    this.ready();
    const row = await this.client.orm.public.CustomerSession.where({ tokenHash }).first();
    if (!row) return null;
    if (new Date(row.expiresAt).getTime() <= now.getTime()) {
      await this.deleteByTokenHash(tokenHash);
      return null;
    }
    return String(row.customerId);
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    this.ready();
    await this.client.orm.public.CustomerSession.where({ tokenHash }).delete();
  }

  private async one(query: { email?: string; id?: string }): Promise<Customer | null> {
    this.ready();
    const row = await this.client.orm.public.Customer.where(query).first();
    return row ? toCustomer(row) : null;
  }

  private ready(): void {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada');
  }
}

function toCustomer(row: CustomerRow): Customer {
  return { id: String(row.id), email: row.email, passwordHash: row.passwordHash };
}

function isUnique(error: unknown): boolean {
  return error instanceof Error && /unique/i.test(error.message);
}
