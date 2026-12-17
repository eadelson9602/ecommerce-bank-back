#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/39d799588076ddc0c79ba63a9435562fa2c7541050823bcab5fe39b7f8778861/contract';
import endContract from '../../snapshots/39d799588076ddc0c79ba63a9435562fa2c7541050823bcab5fe39b7f8778861/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bdbaffd6a5ef1c11101c1894abc486b5748c861ccd1bf286dc58953cb350c293/contract';
import startContract from '../../snapshots/bdbaffd6a5ef1c11101c1894abc486b5748c861ccd1bf286dc58953cb350c293/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Product',
        column: 'imageAvifSrcSet',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
