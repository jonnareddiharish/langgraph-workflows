import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp, GLOBAL_PREFIX } from './app.setup';
import { Env } from './config/env.validation';

/** Phase 1 has no login, so the API listens on this machine only (docs/standards.md). */
const HOST = '127.0.0.1';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  configureApp(app);

  const port = app.get(ConfigService<Env, true>).get('PORT', { infer: true });
  await app.listen(port, HOST);
  app.get(Logger).log({ msg: 'API listening', url: `http://${HOST}:${port}/${GLOBAL_PREFIX}` });
}

void bootstrap();
