import { defineStep } from '../define-step';

/** Step 11 (C10): the five questions, with evidence, for each idea. A stub until then. */
export const researchNode = defineStep('research', async (state, { logger }) => {
  logger.info({ step: 'research', videoId: state.videoId }, 'Stub step: research');
  return {};
});
