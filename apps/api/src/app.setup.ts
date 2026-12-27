import { INestApplication, NotFoundException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { Logger } from 'nestjs-pino';

export const GLOBAL_PREFIX = 'api/v1';

/** The app-wide settings, shared by main.ts and the tests. */
export function configureApp(app: INestApplication): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.use(rejectOutsidePrefix);
  app.enableShutdownHooks();
}

/**
 * NestJS 12 raises its own 404 only under the global prefix; Express answers the rest with an
 * HTML page. Raising it here gives those paths the standard error shape too.
 */
function rejectOutsidePrefix(req: Request, _res: Response, next: NextFunction): void {
  // Express matches routes without regard to case.
  const inside = `${req.path.toLowerCase()}/`.startsWith(`/${GLOBAL_PREFIX}/`);
  next(inside ? undefined : new NotFoundException(`Cannot ${req.method} ${req.originalUrl}`));
}
