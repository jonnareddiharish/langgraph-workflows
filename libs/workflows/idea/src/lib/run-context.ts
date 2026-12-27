import type { LangGraphRunnableConfig } from '@langchain/langgraph';
import type { IdeaStep } from '@lgw/shared/types';

/** The part of a pino logger the workflow uses, so the graph doesn't depend on NestJS. */
export interface WorkflowLogger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
  debug(obj: object, msg?: string): void;
}

/** Told when each step starts and ends, so the run record can show its times and errors. */
export interface StepListener {
  started(step: IdeaStep): Promise<void> | void;
  finished(step: IdeaStep): Promise<void> | void;
  failed(step: IdeaStep, error: unknown): Promise<void> | void;
}

/**
 * What the caller gives each run, in `config.configurable.run`. LangChain copies only
 * plain values from `configurable` into trace metadata, so these objects stay out of traces.
 */
export interface IdeaRunContext {
  logger: WorkflowLogger;
  steps?: StepListener;
}

export const RUN_CONTEXT_KEY = 'run';

export function runContextOf(config: LangGraphRunnableConfig): IdeaRunContext {
  const context = config.configurable?.[RUN_CONTEXT_KEY] as IdeaRunContext | undefined;
  if (!context) {
    throw new Error(`Workflow 1 needs configurable.${RUN_CONTEXT_KEY}, the run context`);
  }
  return context;
}
