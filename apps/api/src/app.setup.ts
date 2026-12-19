import { INestApplication } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

export const GLOBAL_PREFIX = 'api/v1';

/** The app-wide settings, shared by main.ts and the tests. */
export function configureApp(app: INestApplication): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.enableShutdownHooks();
}
