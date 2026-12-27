import type { Run } from '@lgw/shared/types';
import type { Collection, Db, IndexDescription } from 'mongodb';

/** Collection names (docs/phase-1-poc.md, "Data"). Later steps add theirs here. */
export const COLLECTIONS = {
  runs: 'runs',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export function runsCollection(db: Db): Collection<Run> {
  return db.collection<Run>(COLLECTIONS.runs);
}

/** Indexes per collection, created once at startup (or on first use if MongoDB was down). */
export const INDEXES: Record<CollectionName, IndexDescription[]> = {
  runs: [
    {
      // One queued or running run per video: a second POST gets 409 RUN_IN_PROGRESS.
      name: 'one_active_run_per_video',
      key: { videoId: 1 },
      unique: true,
      partialFilterExpression: { active: true },
    },
    { name: 'status_createdAt', key: { status: 1, createdAt: -1 } },
  ],
};

/** MongoDB's duplicate-key error code, raised when a unique index refuses a write. */
export const DUPLICATE_KEY = 11000;

export function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === DUPLICATE_KEY;
}
