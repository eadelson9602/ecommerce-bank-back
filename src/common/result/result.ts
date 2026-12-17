export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export const Result = {
  ok<T, E = never>(value: T): Result<T, E> {
    return { ok: true, value };
  },
  fail<E, T = never>(error: E): Result<T, E> {
    return { ok: false, error };
  },
};
