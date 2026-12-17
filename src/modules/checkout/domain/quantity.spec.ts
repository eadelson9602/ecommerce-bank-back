import { describe, expect, it } from '@jest/globals';
import { parseQuantity } from './quantity.js';

describe('parseQuantity', () => {
  it('acepta enteros de 1 a 10', () => {
    expect(parseQuantity(1)).toEqual({ ok: true, value: 1 });
    expect(parseQuantity(10)).toEqual({ ok: true, value: 10 });
  });

  it('rechaza cero, once y decimales', () => {
    expect(parseQuantity(0)).toEqual({ ok: false, error: 'QUANTITY_OUT_OF_RANGE' });
    expect(parseQuantity(11)).toEqual({ ok: false, error: 'QUANTITY_OUT_OF_RANGE' });
    expect(parseQuantity(1.5)).toEqual({ ok: false, error: 'QUANTITY_OUT_OF_RANGE' });
  });
});
