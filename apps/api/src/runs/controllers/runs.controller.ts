import { ZodValidationPipe } from '@lgw/shared/nestjs-utils';
import {
  type CreateRunRequest,
  type CreateRunResponse,
  createRunRequestSchema,
} from '@lgw/shared/types';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { RunView } from '../dtos/run-view.dto';
import { RunsService } from '../services/runs.service';

@Controller('runs')
export class RunsController {
  constructor(private readonly runs: RunsService) {}

  /** Starts a run of workflow 1. Answers 202 at once; follow it with GET /runs/:runId. */
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(
    @Body(new ZodValidationPipe(createRunRequestSchema)) body: CreateRunRequest,
    @Req() request: Request & { id?: string | number }
  ): Promise<CreateRunResponse> {
    return this.runs.create(body, String(request.id ?? ''));
  }

  /** The run's status, each step with its times and errors, its counts and its Langfuse trace ID. */
  @Get(':runId')
  get(@Param('runId', new ZodValidationPipe(z.uuid())) runId: string): Promise<RunView> {
    return this.runs.get(runId);
  }
}
