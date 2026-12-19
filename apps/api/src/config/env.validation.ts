import Joi from 'joi';

/** Every environment variable the API reads. The app stops at startup if one is wrong. */
export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  MONGODB_URI: string;
  MONGODB_DB: string;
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
});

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
