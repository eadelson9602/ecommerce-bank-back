import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { HealthController } from '../../infrastructure/health/health.controller.js';
import { AppModule } from './app.module.js';

describe('AppModule', () => {
  it('compone health y los contextos de negocio', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    expect(moduleRef.get(HealthController)).toBeInstanceOf(HealthController);
    await moduleRef.close();
  });
});
