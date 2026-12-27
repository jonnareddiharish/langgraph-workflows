import { Annotation } from '@langchain/langgraph';
import type { StopAfter } from '@lgw/shared/types';

/**
 * The state of one run of workflow 1. Each step adds its own keys as it is built
 * (the transcript in step 2, the ideas in step 4, ...).
 */
export const IdeaState = Annotation.Root({
  runId: Annotation<string>(),
  videoId: Annotation<string>(),
  youtubeUrl: Annotation<string>(),
  stopAfter: Annotation<StopAfter | undefined>(),
  /** Fetch again instead of reusing the cache (D31). */
  refresh: Annotation<boolean>(),
  /** Counts the steps report, such as ideas found; merged across steps. */
  counts: Annotation<Record<string, number>>({
    reducer: (current, update) => ({ ...current, ...update }),
    default: () => ({}),
  }),
});

export type IdeaStateType = typeof IdeaState.State;
export type IdeaStateUpdate = typeof IdeaState.Update;
export type IdeaInput = Pick<
  IdeaStateType,
  'runId' | 'videoId' | 'youtubeUrl' | 'stopAfter' | 'refresh'
>;
