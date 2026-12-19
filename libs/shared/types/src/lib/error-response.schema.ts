import { z } from 'zod';

/** The one shape every API error has (docs/standards.md, "NestJS"). */
export const errorResponseSchema = z.object({
  statusCode: z.number().int(),
  error: z.string(),
  message: z.string(),
  code: z.string().optional(),
  timestamp: z.iso.datetime(),
  path: z.string(),
  correlationId: z.string(),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
