import { beforeEach, describe, expect, it, vi } from 'vitest';

const { connect } = vi.hoisted(() => ({
  connect: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../prisma/db.js', () => ({
  db: { connect },
}));

import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const controller = new HealthController();

  beforeEach(() => {
    connect.mockClear();
    vi.unstubAllEnvs();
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
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DATABASE_URL', '');

    expect(await controller.ready()).toEqual({
      status: 'ok',
      checks: { database: 'not_configured' },
    });
    expect(connect).not.toHaveBeenCalled();
  });

  it('marca la base como conectada cuando hay url y no es una prueba', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DATABASE_URL', 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce');

    expect(await controller.ready()).toEqual({
      status: 'ok',
      checks: { database: 'up' },
    });
    expect(connect).toHaveBeenCalledWith({
      url: 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce',
    });
  });
});
