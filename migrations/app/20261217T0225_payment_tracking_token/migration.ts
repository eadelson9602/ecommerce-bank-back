#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6826911ce6d5ecd0e98b42bd683c7ab061bf6e2c7ae72b23e33bdb8b5908c1a2/contract';
import endContract from '../../snapshots/6826911ce6d5ecd0e98b42bd683c7ab061bf6e2c7ae72b23e33bdb8b5908c1a2/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a38c7f4ff13c0736844e0820d43d8cd6055d96932abe082724df2823843489d0/contract';
import startContract from '../../snapshots/a38c7f4ff13c0736844e0820d43d8cd6055d96932abe082724df2823843489d0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('trackingTokenHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'Payment',
        constraint: 'Payment_trackingTokenHash_key',
        columns: ['trackingTokenHash'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
