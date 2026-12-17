import { Result } from '../../../common/result/result.js';

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72;

export function parsePassword(value: string): Result<string, 'PASSWORD_INVALID'> {
  if (value.length < MIN_PASSWORD || value.length > MAX_PASSWORD) {
    return Result.fail('PASSWORD_INVALID');
  }
  return Result.ok(value);
}
