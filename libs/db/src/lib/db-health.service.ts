import { performance } from 'node:perf_hooks';
import type { ServiceHealth } from '@lgw/shared/types';
import { Inject, Injectable } from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';
import { MONGO_CLIENT, MONGO_DB } from './db.constants';

@Injectable()
export class DbHealthService {
  constructor(
    @Inject(MONGO_CLIENT) private readonly client: MongoClient,
    @Inject(MONGO_DB) private readonly db: Db
  ) {}

  /** Pings MongoDB. Never throws: a failure is reported as "down". */
  async check(): Promise<ServiceHealth> {
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    try {
      // If the first connection failed (MongoDB was down at startup), the driver keeps a
      // closed topology and every later call fails with "Topology is closed", even after
      // MongoDB is back. connect() replaces a closed topology and does nothing when connected.
      await this.client.connect();
      await this.db.command({ ping: 1 });
      return { status: 'up', latencyMs: elapsed() };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: elapsed(),
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
