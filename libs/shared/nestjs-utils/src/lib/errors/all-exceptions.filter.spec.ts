import { errorResponseSchema } from '@lgw/shared/types';
import { Body, Controller, Get, HttpStatus, INestApplication, Post } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { LoggerModule } from 'nestjs-pino';
import request from 'supertest';
import { z } from 'zod';
import { CORRELATION_ID_HEADER, createLoggerParams } from '../logging/logger-params';
import { ZodValidationPipe } from '../validation/zod-validation.pipe';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { AppError } from './app-error';

@Controller('things')
class ThingsController {
  @Post()
  create(@Body(new ZodValidationPipe(z.object({ name: z.string().min(1) }))) body: unknown) {
    return body;
  }

  @Get('busy')
  busy() {
    throw new AppError(
      'RUN_IN_PROGRESS',
      'A run for this video is in progress',
      HttpStatus.CONFLICT
    );
  }

  @Get('boom')
  boom() {
    throw new Error('database password is hunter2');
  }
}

describe('AllExceptionsFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [LoggerModule.forRoot(createLoggerParams({ pretty: false, level: 'silent' }))],
      controllers: [ThingsController],
      providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(() => app.close());

  it('gives a validation failure the standard shape and the VALIDATION_FAILED code', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/things').send({ name: '' });

    expect(res.status).toBe(400);
    const body = errorResponseSchema.parse(res.body);
    expect(body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_FAILED',
      path: '/api/v1/things',
    });
    expect(body.message).toMatch(/^name: /);
    expect(body.correlationId).toBe(res.headers[CORRELATION_ID_HEADER]);
  });

  it('keeps the code of an AppError', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/things/busy');

    expect(res.status).toBe(409);
    expect(errorResponseSchema.parse(res.body)).toMatchObject({
      error: 'Conflict',
      code: 'RUN_IN_PROGRESS',
    });
  });

  it('answers malformed JSON with 400 in the standard shape', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/things')
      .set('content-type', 'application/json')
      .send('{"name": ');

    expect(res.status).toBe(400);
    const body = errorResponseSchema.parse(res.body);
    expect(body.statusCode).toBe(400);
    // The body parser fails before the logger middleware runs; the ID must still be there.
    expect(body.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.correlationId).toBe(res.headers[CORRELATION_ID_HEADER]);
  });

  it('answers an unknown route with 404 in the standard shape', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/nowhere');

    expect(res.status).toBe(404);
    expect(errorResponseSchema.parse(res.body).error).toBe('Not Found');
  });

  it('hides the message and stack of an unexpected error', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/things/boom');

    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(res.body).not.toHaveProperty('stack');
  });

  it('reuses a correlation ID the caller sends', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/nowhere')
      .set(CORRELATION_ID_HEADER, 'abc-123');

    expect(res.body.correlationId).toBe('abc-123');
    expect(res.headers[CORRELATION_ID_HEADER]).toBe('abc-123');
  });
});
