import { HttpStatus, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { AppError } from '../errors/app-error';

export const VALIDATION_FAILED = 'VALIDATION_FAILED';

/**
 * Validates a request body (or query, or param) against a zod schema.
 * Usage: `@Body(new ZodValidationPipe(createRunSchema)) body: CreateRun`.
 */
export class ZodValidationPipe<TSchema extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.map(String).join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new AppError(VALIDATION_FAILED, message, HttpStatus.BAD_REQUEST);
    }
    return result.data;
  }
}
