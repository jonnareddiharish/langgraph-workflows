import { z } from 'zod';
import { AppError } from '../errors/app-error';
import { VALIDATION_FAILED, ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(
    z.object({ youtubeUrl: z.url(), refresh: z.boolean().default(false) })
  );

  it('returns the parsed value, with defaults filled in', () => {
    expect(pipe.transform({ youtubeUrl: 'https://youtu.be/SfLzykfp_dg' })).toEqual({
      youtubeUrl: 'https://youtu.be/SfLzykfp_dg',
      refresh: false,
    });
  });

  it('throws a VALIDATION_FAILED error that names each bad field', () => {
    expect.assertions(4);
    try {
      pipe.transform({ youtubeUrl: 'not a url', refresh: 'yes' });
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe(VALIDATION_FAILED);
      expect((error as AppError).getStatus()).toBe(400);
      expect((error as AppError).message).toMatch(/youtubeUrl: .+; refresh: .+/);
    }
  });

  it('names the root when the body is not an object', () => {
    expect(() => pipe.transform(undefined)).toThrow(/\(root\)/);
  });
});
