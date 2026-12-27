import { randomUUID } from 'node:crypto';
import { DB_MODULE_OPTIONS, type DbModuleOptions, MONGO_DB, runsCollection } from '@lgw/db';
import { startTestMongo } from '@lgw/db/testing';
import { errorResponseSchema, type Run } from '@lgw/shared/types';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Db } from 'mongodb';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';

const VIDEO = 'SfLzykfp_dg';
const URL = `https://www.youtube.com/watch?v=${VIDEO}`;

async function startApp(uri: string): Promise<INestApplication> {
  const dbOptions: DbModuleOptions = { uri, dbName: 'lgw-runs-test' };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DB_MODULE_OPTIONS)
    .useValue(dbOptions)
    .compile();
  const app = moduleRef.createNestApplication({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return app;
}

/** Polls GET /runs/:id until the run leaves queued and running. */
async function waitForEnd(app: INestApplication, runId: string) {
  for (let i = 0; i < 100; i++) {
    const res = await request(app.getHttpServer()).get(`/api/v1/runs/${runId}`);
    if (!['queued', 'running'].includes(res.body.status)) {
      return res;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Run ${runId} did not end`);
}

function storedRun(overrides: Partial<Run>): Run {
  return {
    _id: randomUUID(),
    workflow: 'idea',
    youtubeUrl: URL,
    videoId: VIDEO,
    refresh: false,
    status: 'running',
    active: true,
    steps: [],
    counts: {},
    correlationId: 'earlier',
    createdAt: new Date(),
    ...overrides,
  };
}

describe('runs API', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication;
  let db: Db;

  beforeAll(async () => {
    mongo = await startTestMongo();
    app = await startApp(mongo.getUri());
    db = app.get(MONGO_DB);
  });

  afterAll(async () => {
    await app.close();
    await mongo.stop();
  });

  afterEach(() => runsCollection(db).deleteMany({}));

  it('answers 202 at once, then runs every stub step to the user call', async () => {
    const started = Date.now();
    const res = await request(app.getHttpServer())
      .post('/api/v1/runs')
      .send({ youtubeUrl: `https://youtu.be/${VIDEO}` });

    expect(res.status).toBe(202);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(res.body).toEqual({ runId: expect.any(String), videoId: VIDEO, status: 'queued' });

    const end = await waitForEnd(app, res.body.runId);
    expect(end.body).toMatchObject({
      runId: res.body.runId,
      status: 'awaiting-call',
      videoId: VIDEO,
      correlationId: res.headers['x-correlation-id'],
    });
    expect(end.body).not.toHaveProperty('active');
    expect(end.body).not.toHaveProperty('langfuseTraceId'); // tracing is off in tests
    expect(end.body.steps.map((s: { name: string }) => s.name)).toEqual([
      'transcript',
      'split-ideas',
      'quick-check',
      'research',
      'match-and-save',
    ]);
    for (const step of end.body.steps) {
      expect(step).toMatchObject({ status: 'done', durationMs: expect.any(Number) });
      expect(new Date(step.endedAt) >= new Date(step.startedAt)).toBe(true);
    }
    expect(end.body.startedAt).toEqual(expect.any(String));
    expect(end.body.endedAt).toEqual(expect.any(String));
  });

  it('stops after the step named in stopAfter', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/runs')
      .send({ youtubeUrl: URL, stopAfter: 'ideas' });

    const end = await waitForEnd(app, res.body.runId);
    expect(end.body.status).toBe('stopped');
    expect(end.body.stopAfter).toBe('ideas');
    expect(end.body.steps.map((s: { name: string }) => s.name)).toEqual([
      'transcript',
      'split-ideas',
    ]);
  });

  it('refuses a second run for a video that is still running', async () => {
    await runsCollection(db).insertOne(storedRun({}));

    const res = await request(app.getHttpServer()).post('/api/v1/runs').send({ youtubeUrl: URL });

    expect(res.status).toBe(409);
    expect(errorResponseSchema.parse(res.body).code).toBe('RUN_IN_PROGRESS');
  });

  it('allows a new run once the earlier one has ended', async () => {
    const { active: _active, ...finished } = storedRun({ status: 'stopped' });
    await runsCollection(db).insertOne(finished);

    const res = await request(app.getHttpServer()).post('/api/v1/runs').send({ youtubeUrl: URL });

    expect(res.status).toBe(202);
    await waitForEnd(app, res.body.runId);
  });

  it.each([
    [
      'a URL that is not YouTube',
      { youtubeUrl: 'https://example.com/video' },
      'INVALID_YOUTUBE_URL',
    ],
    ['an unknown stopAfter', { youtubeUrl: URL, stopAfter: 'opportunities' }, 'VALIDATION_FAILED'],
    ['a missing URL', {}, 'VALIDATION_FAILED'],
  ])('rejects %s with 400', async (_case, body, code) => {
    const res = await request(app.getHttpServer()).post('/api/v1/runs').send(body);

    expect(res.status).toBe(400);
    expect(errorResponseSchema.parse(res.body).code).toBe(code);
  });

  it('answers 404 for an unknown run and 400 for an ID that is not a UUID', async () => {
    const missing = await request(app.getHttpServer()).get(`/api/v1/runs/${randomUUID()}`);
    const malformed = await request(app.getHttpServer()).get('/api/v1/runs/not-a-uuid');

    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('RUN_NOT_FOUND');
    expect(malformed.status).toBe(400);
  });

  it('marks runs left running by a stopped API as interrupted at startup', async () => {
    const leftOver = storedRun({});
    await runsCollection(db).insertOne(leftOver);

    const restarted = await startApp(mongo.getUri());
    const res = await request(restarted.getHttpServer()).get(`/api/v1/runs/${leftOver._id}`);
    await restarted.close();

    expect(res.body).toMatchObject({ status: 'interrupted', error: { code: 'INTERRUPTED' } });
    const fresh = await request(app.getHttpServer()).post('/api/v1/runs').send({ youtubeUrl: URL });
    expect(fresh.status).toBe(202); // the video is free again
    await waitForEnd(app, fresh.body.runId);
  });
});
