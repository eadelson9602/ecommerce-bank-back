export const CHECKOUT_COOKIE = 'checkout_session';
export const CUSTOMER_COOKIE = 'customer_session';
export const CHECKOUT_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  const found = header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!found) return undefined;
  const value = decodeURIComponent(found.slice(name.length + 1));
  return value || undefined;
}

export function sessionCookie(name: string, value: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${CHECKOUT_COOKIE_MAX_AGE}${secure}`;
}

export function clearCookie(name: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}
