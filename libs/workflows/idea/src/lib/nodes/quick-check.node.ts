import { defineStep } from '../define-step';

/** Step 5 (C4): one search per idea drops the clear non-starters. A stub until then. */
export const quickCheckNode = defineStep('quick-check', async (state, { logger }) => {
  logger.info({ step: 'quick-check', videoId: state.videoId }, 'Stub step: quick-check');
  return {};
});
