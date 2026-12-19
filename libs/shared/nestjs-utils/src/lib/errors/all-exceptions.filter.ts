import { STATUS_CODES } from 'node:http';
import type { ErrorResponse } from '@lgw/shared/types';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { correlationIdFor } from '../logging/logger-params';

type RequestWithId = Request & { id?: string | number };

interface Described {
  statusCode: number;
  message: string;
  code?: string;
}

/**
 * Turns every error into the one error shape (docs/standards.md).
 * Stack traces go to the log, never into the response.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();

    const { statusCode, message, code } = describe(exception);
    const body: ErrorResponse = {
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message,
      ...(code ? { code } : {}),
      timestamp: new Date().toISOString(),
      path: request.originalUrl ?? request.url,
      // Errors raised before the logger middleware runs (such as malformed JSON) have no ID yet.
      correlationId:
        request.id === undefined ? correlationIdFor(request, response) : String(request.id),
    };

    if (statusCode >= 500) {
      this.logger.error({ err: exception, path: body.path }, 'Request failed with a server error');
    } else {
      this.logger.warn({ statusCode, code, message, path: body.path }, 'Request failed');
    }

    response.status(statusCode).json(body);
  }
}

function describe(exception: unknown): Described {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const payload = exception.getResponse();
    if (typeof payload === 'string') {
      return { statusCode, message: payload };
    }
    const { message, code } = payload as { message?: unknown; code?: unknown };
    return {
      statusCode,
      message: Array.isArray(message)
        ? message.join('; ')
        : typeof message === 'string'
          ? message
          : exception.message,
      code: typeof code === 'string' ? code : undefined,
    };
  }

  // Errors raised before a route runs, such as Express's JSON body parser,
  // carry their own 4xx status and a message that is safe to show.
  const status = (exception as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const message = (exception as { message?: unknown }).message;
    return {
      statusCode: status,
      message: typeof message === 'string' ? message : (STATUS_CODES[status] ?? 'Bad request'),
    };
  }

  return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' };
}
