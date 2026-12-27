import { defineStep } from '../define-step';

/** Step 2 (C1): the Telugu transcript and the video's details. A stub until then. */
export const transcriptNode = defineStep('transcript', async (state, { logger }) => {
  logger.info({ step: 'transcript', videoId: state.videoId }, 'Stub step: transcript');
  return {};
});
