// Test helpers, imported as `@lgw/db/testing`. Kept out of `@lgw/db` so the app never loads
// mongodb-memory-server, a dev dependency.
import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Starts an in-memory MongoDB. On this machine a start can take over 10 seconds (the library's
 * default limit) when several test files start one at the same time.
 */
export function startTestMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
}
