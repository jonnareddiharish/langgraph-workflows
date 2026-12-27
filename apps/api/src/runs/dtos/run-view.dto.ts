import type { Run } from '@lgw/shared/types';

/** What GET /api/v1/runs/:runId returns: the run record, with `runId` in place of `_id`. */
export type RunView = Omit<Run, '_id' | 'active'> & { runId: string };

export function toRunView({ _id, active: _active, ...rest }: Run): RunView {
  return { runId: _id, ...rest };
}
