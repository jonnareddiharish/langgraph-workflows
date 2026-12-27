import Joi from 'joi';

/** Every environment variable the API reads. The app stops at startup if one is wrong. */
export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  MONGODB_URI: string;
  MONGODB_DB: string;
  /** Langfuse keys: secrets, so no defaults. Without both, tracing is off. */
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
  LANGFUSE_BASE_URL: string;
}

/** An empty value (`NAME=` in .env) counts as unset, so the default applies. */
export const envValidationSchema = Joi.object<Env, true>({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .empty('')
    .default('development'),
  PORT: Joi.number().port().empty('').default(3001),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .empty('')
    .default('info'),
  MONGODB_URI: Joi.string()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .required(),
  MONGODB_DB: Joi.string().empty('').default('langgraph-workflows'),
  LANGFUSE_PUBLIC_KEY: Joi.string()
    .pattern(/^pk-lf-/)
    .empty(''),
  LANGFUSE_SECRET_KEY: Joi.string()
    .pattern(/^sk-lf-/)
    .empty(''),
  LANGFUSE_BASE_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .empty('')
    .default('http://localhost:3000'),
}).and('LANGFUSE_PUBLIC_KEY', 'LANGFUSE_SECRET_KEY');

/**
 * For `ConfigModule.forRoot({ validate })`. Reports every bad variable at once,
 * and ignores the many unrelated variables in process.env.
 */
export function validateEnv(config: Record<string, unknown>): Env {
  const { value, error } = envValidationSchema.validate(config, {
    abortEarly: false,
    allowUnknown: true,
  });
  if (error) {
    throw new Error(`Invalid environment: ${error.message}`);
  }
  return value;
}
