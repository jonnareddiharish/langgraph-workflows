import type { Callbacks } from '@langchain/core/callbacks/manager';
import { END, START, StateGraph } from '@langchain/langgraph';
import { type IdeaStep, STOP_AFTER_STEP } from '@lgw/shared/types';
import { type IdeaInput, IdeaState, type IdeaStateType } from './idea.state';
import { matchAndSaveNode } from './nodes/match-and-save.node';
import { quickCheckNode } from './nodes/quick-check.node';
import { researchNode } from './nodes/research.node';
import { splitIdeasNode } from './nodes/split-ideas.node';
import { transcriptNode } from './nodes/transcript.node';
import { type IdeaRunContext, RUN_CONTEXT_KEY } from './run-context';

export const IDEA_GRAPH_NAME = 'workflow-1-idea';

/** Goes on to `next`, unless the run was asked to stop after `step`. */
function stopAfterOr<Next extends IdeaStep>(step: IdeaStep, next: Next) {
  return (state: IdeaStateType): Next | typeof END =>
    state.stopAfter && STOP_AFTER_STEP[state.stopAfter] === step ? END : next;
}

/**
 * Workflow 1 (docs/workflows.md): transcript → split into ideas → quick check → research →
 * match and save. No checkpointer: a run ends where a person must decide (D8).
 */
export function buildIdeaGraph() {
  return new StateGraph(IdeaState)
    .addNode('transcript', transcriptNode)
    .addNode('split-ideas', splitIdeasNode)
    .addNode('quick-check', quickCheckNode)
    .addNode('research', researchNode)
    .addNode('match-and-save', matchAndSaveNode)
    .addEdge(START, 'transcript')
    .addConditionalEdges('transcript', stopAfterOr('transcript', 'split-ideas'), [
      'split-ideas',
      END,
    ])
    .addConditionalEdges('split-ideas', stopAfterOr('split-ideas', 'quick-check'), [
      'quick-check',
      END,
    ])
    .addConditionalEdges('quick-check', stopAfterOr('quick-check', 'research'), ['research', END])
    .addConditionalEdges('research', stopAfterOr('research', 'match-and-save'), [
      'match-and-save',
      END,
    ])
    .addEdge('match-and-save', END)
    .compile({ name: IDEA_GRAPH_NAME });
}

export type IdeaGraph = ReturnType<typeof buildIdeaGraph>;

export interface InvokeIdeaOptions {
  context: IdeaRunContext;
  /** LangChain callbacks, such as Langfuse's CallbackHandler. */
  callbacks?: Callbacks;
  signal?: AbortSignal;
}

/** Runs workflow 1 once and returns its final state. */
export function invokeIdeaWorkflow(
  graph: IdeaGraph,
  input: IdeaInput,
  { context, callbacks, signal }: InvokeIdeaOptions
): Promise<IdeaStateType> {
  return graph.invoke(input, {
    configurable: { [RUN_CONTEXT_KEY]: context },
    callbacks,
    signal,
    runName: IDEA_GRAPH_NAME,
    metadata: { runId: input.runId, videoId: input.videoId },
  });
}

/** How a run that finished without an error ended. */
export function outcomeOf(state: Pick<IdeaStateType, 'stopAfter'>): 'stopped' | 'awaiting-call' {
  return state.stopAfter ? 'stopped' : 'awaiting-call';
}
