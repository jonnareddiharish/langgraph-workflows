import { z } from 'zod';

/**
 * The nodes of workflow 1, in order. They are named after their files (`split-ideas.node.ts`),
 * because LangGraph refuses a node with the same name as a state key, such as `ideas`.
 */
export const IDEA_STEPS = [
  'transcript',
  'split-ideas',
  'quick-check',
  'research',
  'match-and-save',
] as const;
export const ideaStepSchema = z.enum(IDEA_STEPS);
export type IdeaStep = z.infer<typeof ideaStepSchema>;

/** Where a run may end early, as the API names it (docs/phase-1-poc.md). */
export const stopAfterSchema = z.enum(['transcript', 'ideas', 'quick-check', 'research']);
export type StopAfter = z.infer<typeof stopAfterSchema>;

/** The node each `stopAfter` value ends after. */
export const STOP_AFTER_STEP: Record<StopAfter, IdeaStep> = {
  transcript: 'transcript',
  ideas: 'split-ideas',
  'quick-check': 'quick-check',
  research: 'research',
};

/**
 * queued → running → awaiting-call (reached the user's decision), stopped (reached stopAfter),
 * failed, or interrupted (the API restarted mid-run).
 */
export const runStatusSchema = z.enum([
  'queued',
  'running',
  'awaiting-call',
  'stopped',
  'failed',
  'interrupted',
]);
export type RunStatus = z.infer<typeof runStatusSchema>;

/** A run still holds its video: a second run for the same video gets 409 RUN_IN_PROGRESS. */
export const ACTIVE_RUN_STATUSES: readonly RunStatus[] = ['queued', 'running'];

export const runErrorSchema = z.object({
  code: z.string().optional(),
  message: z.string(),
});

export const runStepSchema = z.object({
  name: ideaStepSchema,
  status: z.enum(['running', 'done', 'failed']),
  startedAt: z.date(),
  endedAt: z.date().optional(),
  durationMs: z.number().int().nonnegative().optional(),
  error: runErrorSchema.optional(),
});
export type RunStep = z.infer<typeof runStepSchema>;

/** One document in `runs`: one run of workflow 1. `_id` is a UUID. */
export const runSchema = z.object({
  _id: z.uuid(),
  workflow: z.literal('idea').default('idea'),
  youtubeUrl: z.url(),
  videoId: z.string(),
  stopAfter: stopAfterSchema.optional(),
  refresh: z.boolean().default(false),
  status: runStatusSchema,
  /** Present (true) only while queued or running; a unique index on videoId uses it. */
  active: z.literal(true).optional(),
  steps: z.array(runStepSchema).default([]),
  /** Counts each step reports, such as ideas found. Empty until the steps exist. */
  counts: z.record(z.string(), z.number().int().nonnegative()).default({}),
  error: runErrorSchema.optional(),
  langfuseTraceId: z.string().optional(),
  correlationId: z.string(),
  createdAt: z.date(),
  startedAt: z.date().optional(),
  endedAt: z.date().optional(),
});
export type Run = z.infer<typeof runSchema>;

/** Body of POST /api/v1/runs. */
export const createRunRequestSchema = z.object({
  youtubeUrl: z.string().trim().min(1),
  stopAfter: stopAfterSchema.optional(),
  refresh: z.boolean().default(false),
});
export type CreateRunRequest = z.infer<typeof createRunRequestSchema>;

/** 202 answer of POST /api/v1/runs. */
export const createRunResponseSchema = z.object({
  runId: z.uuid(),
  videoId: z.string(),
  status: runStatusSchema,
});
export type CreateRunResponse = z.infer<typeof createRunResponseSchema>;
