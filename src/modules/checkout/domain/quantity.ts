import { Result } from '../../../common/result/result.js';

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

export function parseQuantity(value: number): Result<number, 'QUANTITY_OUT_OF_RANGE'> {
  if (!Number.isInteger(value) || value < MIN_QUANTITY || value > MAX_QUANTITY) {
    return Result.fail('QUANTITY_OUT_OF_RANGE');
  }
  return Result.ok(value);
}
