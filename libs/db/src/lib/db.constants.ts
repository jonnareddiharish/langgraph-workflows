/** Injection token for the shared MongoClient. */
export const MONGO_CLIENT = Symbol('MONGO_CLIENT');

/** Injection token for the app's database (a `Db`). */
export const MONGO_DB = Symbol('MONGO_DB');

/** Injection token for the options given to `DbModule.forRootAsync`. */
export const DB_MODULE_OPTIONS = Symbol('DB_MODULE_OPTIONS');
