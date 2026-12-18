#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/39d799588076ddc0c79ba63a9435562fa2c7541050823bcab5fe39b7f8778861/contract';
import startContract from '../../snapshots/39d799588076ddc0c79ba63a9435562fa2c7541050823bcab5fe39b7f8778861/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a38c7f4ff13c0736844e0820d43d8cd6055d96932abe082724df2823843489d0/contract';
import endContract from '../../snapshots/a38c7f4ff13c0736844e0820d43d8cd6055d96932abe082724df2823843489d0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'CustomerSession',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('customerId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('expiresAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'CustomerSession',
        constraint: 'CustomerSession_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CustomerSession',
        index: 'CustomerSession_customerId_idx_b2a8a46c',
        columns: ['customerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CustomerSession',
        foreignKey: {
          name: 'CustomerSession_customerId_fkey',
          columns: ['customerId'],
          references: { schema: 'public', table: 'Customer', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
