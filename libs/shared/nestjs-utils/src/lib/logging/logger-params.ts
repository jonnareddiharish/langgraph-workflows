import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

/** A caller may send its own correlation ID; anything odd is replaced. */
const SAFE_CORRELATION_ID = /^[A-Za-z0-9._-]{1,100}$/;

export interface LoggerOptions {
  /** Pretty, single-line logs for a person; JSON lines for everything else. */
  pretty: boolean;
  level: string;
}

/** Paths pino replaces with "[redacted]": credentials never reach the log. */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  '*.apiKey',
  '*.password',
  '*.secret',
  '*.token',
];

/**
 * The request's correlation ID: the one already given to this response, else a safe one
 * the caller sent, else a new UUID. It is also sent back in the x-correlation-id header.
 */
export function correlationIdFor(req: IncomingMessage, res: ServerResponse): string {
  const given = res.getHeader(CORRELATION_ID_HEADER);
  if (typeof given === 'string') {
    return given;
  }
  const sent = req.headers[CORRELATION_ID_HEADER];
  const id = typeof sent === 'string' && SAFE_CORRELATION_ID.test(sent) ? sent : randomUUID();
  if (!res.headersSent) {
    res.setHeader(CORRELATION_ID_HEADER, id);
  }
  return id;
}

export function createLoggerParams({ pretty, level }: LoggerOptions): Params {
  return {
    pinoHttp: {
      level,
      genReqId: correlationIdFor,
      customProps: (req) => ({ correlationId: req.id }),
      redact: { paths: REDACT_PATHS, censor: '[redacted]' },
      transport: pretty
        ? {
            target: 'pino-pretty',
            options: { singleLine: true, translateTime: 'SYS:HH:MM:ss.l', ignore: 'pid,hostname' },
          }
        : undefined,
    },
  };
}
