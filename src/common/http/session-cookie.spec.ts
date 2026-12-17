import { afterEach, describe, expect, it } from '@jest/globals';
import {
  CHECKOUT_COOKIE,
  CUSTOMER_COOKIE,
  clearCookie,
  readCookie,
  sessionCookie,
} from './session-cookie.js';

describe('cookies de sesión', () => {
  const previous = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = previous;
  });

  it('lee el valor de la cookie pedida', () => {
    expect(readCookie(`a=1; ${CHECKOUT_COOKIE}=abc-123`, CHECKOUT_COOKIE)).toBe('abc-123');
    expect(readCookie(undefined, CHECKOUT_COOKIE)).toBeUndefined();
    expect(readCookie('otra=1', CHECKOUT_COOKIE)).toBeUndefined();
    expect(readCookie(`${CHECKOUT_COOKIE}=`, CHECKOUT_COOKIE)).toBeUndefined();
  });

  it('marca la cookie como HttpOnly y, en producción, Secure', () => {
    process.env.NODE_ENV = 'test';
    expect(sessionCookie(CHECKOUT_COOKIE, 'abc')).toContain('HttpOnly');
    expect(clearCookie(CHECKOUT_COOKIE)).not.toContain('Secure');
    expect(sessionCookie(CHECKOUT_COOKIE, 'abc')).toContain('SameSite=Lax');
    expect(sessionCookie(CHECKOUT_COOKIE, 'abc')).not.toContain('Secure');

    process.env.NODE_ENV = 'production';
    expect(sessionCookie(CHECKOUT_COOKIE, 'abc')).toContain('Secure');
    expect(sessionCookie(CUSTOMER_COOKIE, 'abc')).toContain('HttpOnly');
    expect(sessionCookie(CUSTOMER_COOKIE, 'abc')).toContain('SameSite=Lax');
    expect(sessionCookie(CUSTOMER_COOKIE, 'abc')).toContain('Secure');
    expect(clearCookie(CHECKOUT_COOKIE)).toContain('Max-Age=0');
  });
});
