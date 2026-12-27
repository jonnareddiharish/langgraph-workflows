import { DB_MODULE_OPTIONS, DbModuleOptions } from '@lgw/db';
import { startTestMongo } from '@lgw/db/testing';
import { errorResponseSchema, healthResponseSchema } from '@lgw/shared/types';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from '../../app.setup';

/** The whole app, as main.ts builds it, but on the given MongoDB. */
async function startApp(uri: string, serverSelectionTimeoutMS = 5000): Promise<INestApplication> {
  const dbOptions: DbModuleOptions = { uri, dbName: 'lgw-test', serverSelectionTimeoutMS };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DB_MODULE_OPTIONS)
    .useValue(dbOptions)
    .compile();
  const app = moduleRef.createNestApplication({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return app;
}

describe('GET /api/v1/health', () => {
  let mongo: MongoMemoryServer;

  beforeAll(async () => {
    mongo = await startTestMongo();
  });

  afterAll(() => mongo.stop());

  it('reports ok with MongoDB up', async () => {
    const app = await startApp(mongo.getUri());
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    await app.close();

    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(res.body);
    expect(body.status).toBe('ok');
    expect(body.services.mongodb.status).toBe('up');
  });

  it('reports degraded, still with 200, when MongoDB is down', async () => {
    const app = await startApp('mongodb://127.0.0.1:1/', 500);
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    await app.close();

    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(res.body);
    expect(body.status).toBe('degraded');
    expect(body.services.mongodb.status).toBe('down');
  });

  it('serves nothing outside the api/v1 prefix', async () => {
    const app = await startApp(mongo.getUri());
    const res = await request(app.getHttpServer()).get('/health');
    await app.close();

    expect(res.status).toBe(404);
    expect(errorResponseSchema.parse(res.body).path).toBe('/health');
  });
});
