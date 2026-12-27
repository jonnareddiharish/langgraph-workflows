import { randomUUID } from 'node:crypto';
import { isDuplicateKeyError } from '@lgw/db';
import { AppError } from '@lgw/shared/nestjs-utils';
import {
  type CreateRunRequest,
  type CreateRunResponse,
  extractYoutubeVideoId,
} from '@lgw/shared/types';
import { HttpStatus, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { type RunView, toRunView } from '../dtos/run-view.dto';
import { RunExecutorService } from './run-executor.service';
import { RunsRepository } from './runs.repository';

export const INVALID_YOUTUBE_URL = 'INVALID_YOUTUBE_URL';
export const RUN_IN_PROGRESS = 'RUN_IN_PROGRESS';
export const RUN_NOT_FOUND = 'RUN_NOT_FOUND';

@Injectable()
export class RunsService {
  constructor(
    private readonly runs: RunsRepository,
    private readonly executor: RunExecutorService,
    private readonly logger: PinoLogger
  ) {
    this.logger.setContext(RunsService.name);
  }

  /** Saves a queued run and starts it in the background; answers before the run does anything. */
  async create(request: CreateRunRequest, correlationId: string): Promise<CreateRunResponse> {
    const videoId = extractYoutubeVideoId(request.youtubeUrl);
    if (!videoId) {
      throw new AppError(
        INVALID_YOUTUBE_URL,
        'youtubeUrl must be a YouTube watch, youtu.be, shorts or live URL',
        HttpStatus.BAD_REQUEST
      );
    }

    const active = await this.runs.findActiveByVideo(videoId);
    if (active) {
      throw this.inProgress(videoId, active._id);
    }

    const runId = randomUUID();
    try {
      await this.runs.insert({
        _id: runId,
        workflow: 'idea',
        youtubeUrl: request.youtubeUrl,
        videoId,
        stopAfter: request.stopAfter,
        refresh: request.refresh,
        status: 'queued',
        active: true,
        steps: [],
        counts: {},
        correlationId,
        createdAt: new Date(),
      });
    } catch (error) {
      // Two POSTs for one video at the same moment: the unique index lets only one in.
      if (isDuplicateKeyError(error)) {
        throw this.inProgress(videoId);
      }
      throw error;
    }

    this.executor.enqueue(runId);
    this.logger.info(
      { runId, videoId, stopAfter: request.stopAfter, waiting: this.executor.waiting },
      'Run queued'
    );
    return { runId, videoId, status: 'queued' };
  }

  async get(runId: string): Promise<RunView> {
    const run = await this.runs.findById(runId);
    if (!run) {
      throw new AppError(RUN_NOT_FOUND, `No run with ID ${runId}`, HttpStatus.NOT_FOUND);
    }
    return toRunView(run);
  }

  private inProgress(videoId: string, runId?: string): AppError {
    return new AppError(
      RUN_IN_PROGRESS,
      `A run for video ${videoId} is already queued or running${runId ? ` (${runId})` : ''}`,
      HttpStatus.CONFLICT
    );
  }
}
