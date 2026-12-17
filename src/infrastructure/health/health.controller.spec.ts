import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const connect = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);

jest.unstable_mockModule('../../prisma/db.js', () => ({
  db: { connect },
}));

const { HealthController: Controller } = await import('./health.controller.js');

describe('HealthController', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const controller = new Controller();

  beforeEach(() => {
    connect.mockClear();
  });

  afterEach(() => {
    restoreEnv('NODE_ENV', previousNodeEnv);
    restoreEnv('DATABASE_URL', previousDatabaseUrl);
  });

  it('responde ok en liveness', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
  });

  it('responde listo sin marcar la base como conectada en pruebas', async () => {
    expect(await controller.ready()).toEqual({
      status: 'ok',
      checks: { database: 'not_configured' },
    });
    expect(connect).not.toHaveBeenCalled();
  });

  it('no marca la base si falta la url de conexión', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.DATABASE_URL;

    expect(await controller.ready()).toEqual({
      status: 'ok',
      checks: { database: 'not_configured' },
    });
    expect(connect).not.toHaveBeenCalled();
  });

  it('marca la base como conectada cuando hay url y no es una prueba', async () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';

    expect(await controller.ready()).toEqual({
      status: 'ok',
      checks: { database: 'up' },
    });
    expect(connect).toHaveBeenCalledWith({
      url: 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce',
    });
  });
});

function restoreEnv(name: 'NODE_ENV' | 'DATABASE_URL', value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}
