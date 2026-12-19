import { envValidationSchema, validateEnv } from './env.validation';

describe('envValidationSchema', () => {
  it('fills in the defaults', () => {
    const { value, error } = envValidationSchema.validate({
      MONGODB_URI: 'mongodb://127.0.0.1:27017',
    });

    expect(error).toBeUndefined();
    expect(value).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3001,
      LOG_LEVEL: 'info',
      MONGODB_DB: 'langgraph-workflows',
    });
  });

  it('treats empty values as unset', () => {
    const { value, error } = envValidationSchema.validate({
      MONGODB_URI: 'mongodb://127.0.0.1:27017',
      NODE_ENV: '',
      PORT: '',
    });

    expect(error).toBeUndefined();
    expect(value).toMatchObject({ NODE_ENV: 'development', PORT: 3001 });
  });

  it('rejects a missing MongoDB URI', () => {
    const { error } = envValidationSchema.validate({});

    expect(error?.message).toContain('"MONGODB_URI" is required');
  });

  it('validateEnv lists every bad variable and ignores unrelated ones', () => {
    expect(() => validateEnv({ PATH: '/usr/bin', PORT: 'abc' })).toThrow(
      /"PORT" must be a number.*"MONGODB_URI" is required/
    );
  });

  it('rejects a URI that is not MongoDB', () => {
    const { error } = envValidationSchema.validate({ MONGODB_URI: 'http://127.0.0.1:27017' });

    expect(error).toBeDefined();
  });
});
