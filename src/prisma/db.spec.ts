import { describe, expect, it } from '@jest/globals';

import { contract, db } from './db.js';

describe('cliente de base de datos', () => {
  it('carga el contrato emitido y el cliente', () => {
    expect(contract).toBeTruthy();
    expect(db.connect).toEqual(expect.any(Function));
  });
});
