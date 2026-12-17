import { describe, expect, it } from '@jest/globals';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';

describe('BcryptPasswordHasher', () => {
  it('guarda la clave con un hash bcrypt', async () => {
    const hasher = new BcryptPasswordHasher();
    const hash = await hasher.hash('clave-segura');

    expect(hash.startsWith('$2')).toBe(true);
    await expect(hasher.verify('clave-segura', hash)).resolves.toBe(true);
    await expect(hasher.verify('otra-clave', hash)).resolves.toBe(false);
  });
});
