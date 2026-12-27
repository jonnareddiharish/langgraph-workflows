import { DbIndexesService, MONGO_DB, runsCollection } from '@lgw/db';
import {
  ACTIVE_RUN_STATUSES,
  type IdeaStep,
  type Run,
  type RunStatus,
  runSchema,
} from '@lgw/shared/types';
import { Inject, Injectable } from '@nestjs/common';
import { Collection, Db } from 'mongodb';

export interface RunError {
  code?: string;
  message: string;
}

/** Reads and writes `runs`. A run record changes as the run moves; its steps are only added to. */
@Injectable()
export class RunsRepository {
  private readonly runs: Collection<Run>;

  constructor(
    @Inject(MONGO_DB) db: Db,
    private readonly indexes: DbIndexesService
  ) {
    this.runs = runsCollection(db);
  }

  /** Inserts a new run. Throws a duplicate-key error if the video already has an active run. */
  async insert(run: Run): Promise<Run> {
    await this.indexes.ready();
    const document = runSchema.parse(run);
    await this.runs.insertOne(document);
    return document;
  }

  async findById(runId: string): Promise<Run | null> {
    const document = await this.runs.findOne({ _id: runId });
    return document ? runSchema.parse(document) : null;
  }

  async findActiveByVideo(videoId: string): Promise<Run | null> {
    return this.runs.findOne({ videoId, active: true });
  }

  async markRunning(runId: string, at: Date): Promise<void> {
    await this.runs.updateOne({ _id: runId }, { $set: { status: 'running', startedAt: at } });
  }

  async setTraceId(runId: string, langfuseTraceId: string): Promise<void> {
    await this.runs.updateOne({ _id: runId }, { $set: { langfuseTraceId } });
  }

  async stepStarted(runId: string, step: IdeaStep, at: Date): Promise<void> {
    await this.runs.updateOne(
      { _id: runId },
      { $push: { steps: { name: step, status: 'running', startedAt: at } } }
    );
  }

  async stepEnded(
    runId: string,
    step: IdeaStep,
    result: { at: Date; durationMs: number; error?: RunError }
  ): Promise<void> {
    await this.runs.updateOne(
      { _id: runId },
      {
        $set: {
          'steps.$[step].status': result.error ? 'failed' : 'done',
          'steps.$[step].endedAt': result.at,
          'steps.$[step].durationMs': result.durationMs,
          ...(result.error ? { 'steps.$[step].error': result.error } : {}),
        },
      },
      { arrayFilters: [{ 'step.name': step, 'step.status': 'running' }] }
    );
  }

  /** Ends a run: it no longer holds its video. */
  async finish(
    runId: string,
    end: { status: RunStatus; at: Date; counts?: Record<string, number>; error?: RunError }
  ): Promise<void> {
    await this.runs.updateOne(
      { _id: runId },
      {
        $set: {
          status: end.status,
          endedAt: end.at,
          ...(end.counts ? { counts: end.counts } : {}),
          ...(end.error ? { error: end.error } : {}),
        },
        $unset: { active: '' },
      }
    );
  }

  /** At startup: runs left queued or running by a stopped API can't resume. Returns how many. */
  async markInterrupted(at: Date): Promise<number> {
    const result = await this.runs.updateMany(
      { status: { $in: [...ACTIVE_RUN_STATUSES] } },
      {
        $set: {
          status: 'interrupted',
          endedAt: at,
          error: { code: 'INTERRUPTED', message: 'The API stopped before the run finished' },
        },
        $unset: { active: '' },
      }
    );
    return result.modifiedCount;
  }
}
