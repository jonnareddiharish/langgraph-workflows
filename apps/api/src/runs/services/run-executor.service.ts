import { performance } from 'node:perf_hooks';
import { TracingService } from '@lgw/ai';
import { AppError } from '@lgw/shared/nestjs-utils';
import type { IdeaStep, Run } from '@lgw/shared/types';
import {
  buildIdeaGraph,
  IDEA_GRAPH_NAME,
  type IdeaGraph,
  invokeIdeaWorkflow,
  outcomeOf,
  type StepListener,
} from '@lgw/workflows/idea';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { type RunError, RunsRepository } from './runs.repository';

/**
 * Runs workflow 1 inside the API process, one run at a time, in the order they were queued
 * (docs/phase-1-poc.md, "How a run works"). The graph lives in libs/workflows/idea, so a
 * separate worker app can take this over later.
 */
@Injectable()
export class RunExecutorService implements OnApplicationBootstrap {
  private readonly graph: IdeaGraph = buildIdeaGraph();
  private readonly queue: string[] = [];
  private draining = false;

  constructor(
    private readonly runs: RunsRepository,
    private readonly tracing: TracingService,
    private readonly logger: PinoLogger
  ) {
    this.logger.setContext(RunExecutorService.name);
  }

  /** A run left queued or running by a stopped API can't resume (D8): mark it interrupted. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const count = await this.runs.markInterrupted(new Date());
      if (count > 0) {
        this.logger.warn({ count }, 'Marked runs left over from the last start as interrupted');
      }
    } catch (error) {
      this.logger.warn({ err: error }, 'Could not check for interrupted runs: MongoDB is down');
    }
  }

  /** Queues a saved run. Returns at once; the run starts after the ones before it. */
  enqueue(runId: string): void {
    this.queue.push(runId);
    setImmediate(() => void this.drain());
  }

  /** How many runs are waiting, not counting the one running. */
  get waiting(): number {
    return this.queue.length;
  }

  private async drain(): Promise<void> {
    if (this.draining) {
      return;
    }
    this.draining = true;
    try {
      for (let runId = this.queue.shift(); runId; runId = this.queue.shift()) {
        await this.execute(runId);
      }
    } finally {
      this.draining = false;
    }
  }

  private async execute(runId: string): Promise<void> {
    const run = await this.runs.findById(runId);
    if (!run) {
      this.logger.error({ runId }, 'A queued run is missing from the database');
      return;
    }
    const logger = this.logger.logger.child({
      runId,
      videoId: run.videoId,
      correlationId: run.correlationId,
    });

    try {
      await this.runs.markRunning(runId, new Date());
      logger.info({ stopAfter: run.stopAfter }, 'Run started');

      const state = await this.tracing.traceRun(
        {
          name: IDEA_GRAPH_NAME,
          sessionId: runId,
          input: { youtubeUrl: run.youtubeUrl, videoId: run.videoId, stopAfter: run.stopAfter },
          metadata: {
            runId,
            videoId: run.videoId,
            correlationId: run.correlationId,
            // Langfuse drops null metadata with a warning per span, so say "all" for a full run.
            stopAfter: run.stopAfter ?? 'all',
          },
        },
        async ({ traceId, callbacks }) => {
          if (traceId) {
            await this.runs.setTraceId(runId, traceId);
          }
          return invokeIdeaWorkflow(this.graph, inputOf(run), {
            context: { logger, steps: this.stepListener(runId) },
            callbacks,
          });
        }
      );

      const status = outcomeOf(state);
      await this.runs.finish(runId, { status, at: new Date(), counts: state.counts });
      logger.info({ status, counts: state.counts }, 'Run ended');
    } catch (error) {
      logger.error({ err: error }, 'Run failed');
      await this.runs
        .finish(runId, { status: 'failed', at: new Date(), error: toRunError(error) })
        .catch((saveError: unknown) =>
          logger.error({ err: saveError }, 'Could not save the failed run')
        );
    }
  }

  /** Saves each step's start and end on the run record. */
  private stepListener(runId: string): StepListener {
    const started = new Map<IdeaStep, number>();
    const elapsed = (step: IdeaStep) =>
      Math.round(performance.now() - (started.get(step) ?? performance.now()));

    return {
      started: async (step) => {
        started.set(step, performance.now());
        await this.runs.stepStarted(runId, step, new Date());
      },
      finished: async (step) => {
        await this.runs.stepEnded(runId, step, { at: new Date(), durationMs: elapsed(step) });
      },
      failed: async (step, error) => {
        await this.runs.stepEnded(runId, step, {
          at: new Date(),
          durationMs: elapsed(step),
          error: toRunError(error),
        });
      },
    };
  }
}

function inputOf(run: Run) {
  return {
    runId: run._id,
    videoId: run.videoId,
    youtubeUrl: run.youtubeUrl,
    stopAfter: run.stopAfter,
    refresh: run.refresh,
  };
}

function toRunError(error: unknown): RunError {
  if (error instanceof AppError) {
    return { code: error.code, message: error.message };
  }
  return {
    code: 'RUN_FAILED',
    message: error instanceof Error ? error.message : String(error),
  };
}
