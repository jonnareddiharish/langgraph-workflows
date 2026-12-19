import { z } from 'zod';

export const serviceHealthSchema = z.object({
  status: z.enum(['up', 'down']),
  latencyMs: z.number().int().nonnegative(),
  error: z.string().optional(),
});

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  uptimeSeconds: z.number().int().nonnegative(),
  timestamp: z.iso.datetime(),
  services: z.record(z.string(), serviceHealthSchema),
});

export type ServiceHealth = z.infer<typeof serviceHealthSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
