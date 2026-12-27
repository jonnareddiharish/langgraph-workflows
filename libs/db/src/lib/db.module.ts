import * as os from 'node:os';
import {
  DynamicModule,
  Global,
  Inject,
  InjectionToken,
  Module,
  ModuleMetadata,
  OnApplicationShutdown,
} from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';
import { DB_MODULE_OPTIONS, MONGO_CLIENT, MONGO_DB } from './db.constants';
import { DbHealthService } from './db-health.service';
import { DbIndexesService } from './db-indexes.service';

export interface DbModuleOptions {
  uri: string;
  dbName: string;
  /** How long a call waits for MongoDB before failing. Kept short so health checks answer fast. */
  serverSelectionTimeoutMS?: number;
}

export interface DbModuleAsyncOptions {
  imports?: ModuleMetadata['imports'];
  inject?: InjectionToken[];
  useFactory: (...args: never[]) => DbModuleOptions | Promise<DbModuleOptions>;
}

/**
 * The MongoDB connection, with the native driver (no Mongoose, D29).
 * The client connects on first use, so the app starts even while MongoDB is down,
 * and the health route reports it.
 */
@Global()
@Module({})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(MONGO_CLIENT) private readonly client: MongoClient) {}

  static forRootAsync(options: DbModuleAsyncOptions): DynamicModule {
    return {
      module: DbModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: DB_MODULE_OPTIONS,
          inject: options.inject ?? [],
          useFactory: options.useFactory,
        },
        {
          provide: MONGO_CLIENT,
          inject: [DB_MODULE_OPTIONS],
          useFactory: (opts: DbModuleOptions) =>
            new MongoClient(opts.uri, {
              appName: 'langgraph-workflows',
              serverSelectionTimeoutMS: opts.serverSelectionTimeoutMS ?? 2000,
              // Leave out fields that are undefined, instead of storing null: the zod schemas
              // accept a missing optional field but not a null one.
              ignoreUndefined: true,
              // The driver loads `os` with a dynamic import() by default. Jest on Node 22 can't run
              // that, and the handshake then lacks its client metadata, which MongoDB rejects.
              runtimeAdapters: { os },
            }),
        },
        {
          provide: MONGO_DB,
          inject: [MONGO_CLIENT, DB_MODULE_OPTIONS],
          useFactory: (client: MongoClient, opts: DbModuleOptions): Db => client.db(opts.dbName),
        },
        DbHealthService,
        DbIndexesService,
      ],
      exports: [MONGO_CLIENT, MONGO_DB, DbHealthService, DbIndexesService],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.close();
  }
}
