import { defineStep } from '../define-step';

/** Step 12 (C11): match ideas to existing opportunities and save them. A stub until then. */
export const matchAndSaveNode = defineStep('match-and-save', async (state, { logger }) => {
  logger.info({ step: 'match-and-save', videoId: state.videoId }, 'Stub step: match-and-save');
  return {};
});
