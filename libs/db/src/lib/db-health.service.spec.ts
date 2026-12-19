import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { DbModule } from './db.module';
import { DbHealthService } from './db-health.service';

async function healthFor(uri: string, serverSelectionTimeoutMS: number) {
  const moduleRef = await Test.createTestingModule({
    imports: [
      DbModule.forRootAsync({
        useFactory: () => ({ uri, dbName: 'lgw-test', serverSelectionTimeoutMS }),
      }),
    ],
  }).compile();
  const result = await moduleRef.get(DbHealthService).check();
  await moduleRef.close();
  return result;
}

describe('DbHealthService', () => {
  let mongo: MongoMemoryServer;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
  });

  afterAll(() => mongo.stop());

  it('reports up when MongoDB answers', async () => {
    const health = await healthFor(mongo.getUri(), 5000);

    expect(health.error).toBeUndefined();
    expect(health.status).toBe('up');
  });

  it('reports down, without throwing, when MongoDB is unreachable', async () => {
    const health = await healthFor('mongodb://127.0.0.1:1/', 500);

    expect(health.status).toBe('down');
    expect(health.error).toEqual(expect.any(String));
  });

  it('recovers when MongoDB comes up after the app started', async () => {
    const late = await MongoMemoryServer.create();
    const uri = late.getUri();
    await late.stop({ doCleanup: false });

    const moduleRef = await Test.createTestingModule({
      imports: [
        DbModule.forRootAsync({
          useFactory: () => ({ uri, dbName: 'lgw-test', serverSelectionTimeoutMS: 2000 }),
        }),
      ],
    }).compile();
    const health = moduleRef.get(DbHealthService);

    try {
      expect((await health.check()).status).toBe('down');

      await late.start(true); // same port as before
      const after = await health.check();

      expect(after.error).toBeUndefined();
      expect(after.status).toBe('up');
    } finally {
      await moduleRef.close();
      await late.stop();
    }
  });
});
