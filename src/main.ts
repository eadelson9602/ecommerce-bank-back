import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { listen, setupApp } from './bootstrap-app.js';
import { AppModule, ObserveInstrument } from './modules/app/app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    instrument: ObserveInstrument,
  });
  setupApp(app);
  await listen(app);
}

await bootstrap();
