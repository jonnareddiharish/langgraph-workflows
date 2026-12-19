import { errorResponseSchema } from './error-response.schema';

describe('errorResponseSchema', () => {
  const valid = {
    statusCode: 409,
    error: 'Conflict',
    message: 'A run for this video is in progress',
    code: 'RUN_IN_PROGRESS',
    timestamp: '2026-12-18T10:00:00.000Z',
    path: '/api/v1/runs',
    correlationId: '9b1c6a52-3a4e-4c55-9e3e-6f1d2f0b7a10',
  };

  it('accepts an error with and without a code', () => {
    expect(errorResponseSchema.parse(valid)).toEqual(valid);
    const { code: _code, ...withoutCode } = valid;
    expect(errorResponseSchema.safeParse(withoutCode).success).toBe(true);
  });

  it('rejects a timestamp that is not ISO 8601', () => {
    expect(errorResponseSchema.safeParse({ ...valid, timestamp: '18/12/2026' }).success).toBe(
      false
    );
  });
});
