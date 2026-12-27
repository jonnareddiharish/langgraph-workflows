import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Db } from 'mongodb';
import { PinoLogger } from 'nestjs-pino';
import { type CollectionName, INDEXES } from './collections';
import { MONGO_DB } from './db.constants';

/**
 * Creates the indexes in `INDEXES`. It tries at startup; if MongoDB is down then, the first
 * write that calls `ready()` tries again, so a unique index is never silently missing.
 */
@Injectable()
export class DbIndexesService implements OnApplicationBootstrap {
  private created?: Promise<void>;

  constructor(
    @Inject(MONGO_DB) private readonly db: Db,
    private readonly logger: PinoLogger
  ) {
    this.logger.setContext(DbIndexesService.name);
  }

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.ready();
    } catch (error) {
      this.logger.warn({ err: error }, 'Could not create MongoDB indexes at startup; will retry');
    }
  }

  /** Resolves once every index exists. Throws if MongoDB is unreachable; the next call retries. */
  ready(): Promise<void> {
    this.created ??= this.createAll().catch((error) => {
      this.created = undefined;
      throw error;
    });
    return this.created;
  }

  private async createAll(): Promise<void> {
    for (const name of Object.keys(INDEXES) as CollectionName[]) {
      const indexes = INDEXES[name];
      if (indexes.length > 0) {
        await this.db.collection(name).createIndexes(indexes);
      }
    }
    this.logger.info({ collections: Object.keys(INDEXES) }, 'MongoDB indexes are in place');
  }
}
