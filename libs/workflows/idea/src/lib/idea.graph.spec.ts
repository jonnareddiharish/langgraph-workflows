import type { IdeaStep, StopAfter } from '@lgw/shared/types';
import { buildIdeaGraph, invokeIdeaWorkflow, outcomeOf } from './idea.graph';
import type { IdeaRunContext } from './run-context';

function recordingContext() {
  const events: string[] = [];
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  const context: IdeaRunContext = {
    logger,
    steps: {
      started: (step: IdeaStep) => {
        events.push(`start ${step}`);
      },
      finished: (step: IdeaStep) => {
        events.push(`end ${step}`);
      },
      failed: (step: IdeaStep) => {
        events.push(`fail ${step}`);
      },
    },
  };
  return { context, events, logger };
}

const input = (stopAfter?: StopAfter) => ({
  runId: '0b9f6c1e-8a4f-4d0e-9a51-0c2b1f9d7e11',
  videoId: 'SfLzykfp_dg',
  youtubeUrl: 'https://www.youtube.com/watch?v=SfLzykfp_dg',
  stopAfter,
  refresh: false,
});

describe('workflow 1 graph (stub steps)', () => {
  const graph = buildIdeaGraph();

  it('runs every step in order and ends at the user call', async () => {
    const { context, events } = recordingContext();

    const state = await invokeIdeaWorkflow(graph, input(), { context });

    expect(events).toEqual([
      'start transcript',
      'end transcript',
      'start split-ideas',
      'end split-ideas',
      'start quick-check',
      'end quick-check',
      'start research',
      'end research',
      'start match-and-save',
      'end match-and-save',
    ]);
    expect(outcomeOf(state)).toBe('awaiting-call');
  });

  it.each([
    ['transcript', 'transcript'],
    ['ideas', 'split-ideas'],
    ['quick-check', 'quick-check'],
    ['research', 'research'],
  ] as const)('stops after %s', async (stopAfter, lastStep) => {
    const { context, events } = recordingContext();

    const state = await invokeIdeaWorkflow(graph, input(stopAfter), { context });

    expect(events.at(-1)).toBe(`end ${lastStep}`);
    expect(events).not.toContain('start match-and-save');
    expect(outcomeOf(state)).toBe('stopped');
  });

  it('logs each stub step with the video ID', async () => {
    const { context, logger } = recordingContext();

    await invokeIdeaWorkflow(graph, input('transcript'), { context });

    expect(logger.info).toHaveBeenCalledWith(
      { step: 'transcript', videoId: 'SfLzykfp_dg' },
      'Stub step: transcript'
    );
  });

  it('refuses to run without a run context', async () => {
    await expect(graph.invoke(input())).rejects.toThrow(/configurable\.run/);
  });
});
