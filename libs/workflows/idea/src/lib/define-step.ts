import type { LangGraphRunnableConfig } from '@langchain/langgraph';
import type { IdeaStep } from '@lgw/shared/types';
import type { IdeaStateType, IdeaStateUpdate } from './idea.state';
import { type IdeaRunContext, runContextOf } from './run-context';

export type StepBody = (
  state: IdeaStateType,
  context: IdeaRunContext,
  config: LangGraphRunnableConfig
) => Promise<IdeaStateUpdate>;

/** Wraps a node so the step listener hears when it starts, ends or fails. */
export function defineStep(name: IdeaStep, body: StepBody) {
  return async (
    state: IdeaStateType,
    config: LangGraphRunnableConfig
  ): Promise<IdeaStateUpdate> => {
    const context = runContextOf(config);
    await context.steps?.started(name);
    try {
      const update = await body(state, context, config);
      await context.steps?.finished(name);
      return update;
    } catch (error) {
      await context.steps?.failed(name, error);
      throw error;
    }
  };
}
