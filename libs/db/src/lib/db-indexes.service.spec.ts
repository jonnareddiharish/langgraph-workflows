import { randomUUID } from 'node:crypto';
import type { Run } from '@lgw/shared/types';
import { Test, TestingModule } from '@nestjs/testing';
import { Db } from 'mongodb';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import { LoggerModule } from 'nestjs-pino';
import { startTestMongo } from '../testing';
import { isDuplicateKeyError, runsCollection } from './collections';
import { MONGO_DB } from './db.constants';
import { DbModule } from './db.module';
import { DbIndexesService } from './db-indexes.service';

function run(videoId: string, active: boolean): Run {
  return {
    _id: randomUUID(),
    workflow: 'idea',
    youtubeUrl: `https://youtu.be/${videoId}`,
    videoId,
    refresh: false,
    status: active ? 'running' : 'stopped',
    ...(active ? { active: true as const } : {}),
    steps: [],
    counts: {},
    correlationId: 'test',
    createdAt: new Date(),
  };
}

describe('DbIndexesService', () => {
  let mongo: MongoMemoryServer;
  let moduleRef: TestingModule;
  let db: Db;

  beforeAll(async () => {
    mongo = await startTestMongo();
    moduleRef = await Test.createTestingModule({
      imports: [
        LoggerModule.forRoot({ pinoHttp: { level: 'silent' } }),
        DbModule.forRootAsync({
          useFactory: () => ({ uri: mongo.getUri(), dbName: 'lgw-test' }),
        }),
      ],
    }).compile();
    await moduleRef.get(DbIndexesService).ready();
    db = moduleRef.get(MONGO_DB);
  });

  afterAll(async () => {
    await moduleRef.close();
    await mongo.stop();
  });

  it('allows one active run per video', async () => {
    await runsCollection(db).insertOne(run('SfLzykfp_dg', true));

    const error = await runsCollection(db)
      .insertOne(run('SfLzykfp_dg', true))
      .catch((e: unknown) => e);

    expect(isDuplicateKeyError(error)).toBe(true);
  });

  it('allows any number of finished runs for the same video', async () => {
    await runsCollection(db).insertOne(run('NOyD8Xid9Mw', false));
    await runsCollection(db).insertOne(run('NOyD8Xid9Mw', false));

    await expect(runsCollection(db).countDocuments({ videoId: 'NOyD8Xid9Mw' })).resolves.toBe(2);
  });

  it('is safe to call again', async () => {
    await expect(moduleRef.get(DbIndexesService).ready()).resolves.toBeUndefined();
  });
});
