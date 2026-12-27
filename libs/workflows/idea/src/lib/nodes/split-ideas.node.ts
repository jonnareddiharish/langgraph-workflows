import { defineStep } from '../define-step';

/** Step 4 (C3): split the transcript into ideas with proven quotes. A stub until then. */
export const splitIdeasNode = defineStep('split-ideas', async (state, { logger }) => {
  logger.info({ step: 'split-ideas', videoId: state.videoId }, 'Stub step: split-ideas');
  return {};
});
