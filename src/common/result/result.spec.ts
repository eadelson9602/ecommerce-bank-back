import { describe, expect, it } from '@jest/globals';

import { Result } from './result.js';

describe('Result', () => {
  it('guarda el valor cuando la operación sale bien', () => {
    const result = Result.ok(3);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(3);
    }
  });

  it('guarda el error cuando la operación falla', () => {
    const result = Result.fail('sin-stock');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('sin-stock');
    }
  });
});
