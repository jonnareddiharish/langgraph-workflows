import { CallbackHandler } from '@langfuse/langchain';
import { Test } from '@nestjs/testing';
import { LoggerModule } from 'nestjs-pino';
import { TracingModule } from './tracing.module';
import { type TracingOptions, TracingService } from './tracing.service';

async function serviceWith(options: TracingOptions) {
  const moduleRef = await Test.createTestingModule({
    imports: [
      LoggerModule.forRoot({ pinoHttp: { level: 'silent' } }),
      TracingModule.forRootAsync({ useFactory: () => options }),
    ],
  }).compile();
  await moduleRef.init();
  return { moduleRef, tracing: moduleRef.get(TracingService) };
}

const params = {
  name: 'workflow-1-idea',
  sessionId: 'run-1',
  input: { videoId: 'SfLzykfp_dg' },
  metadata: { runId: 'run-1' },
};

describe('TracingService', () => {
  it('runs without a trace when the Langfuse keys are missing', async () => {
    const { moduleRef, tracing } = await serviceWith({
      baseUrl: 'http://127.0.0.1:3000',
      environment: 'test',
    });

    const result = await tracing.traceRun(params, async (trace) => {
      expect(trace.traceId).toBeUndefined();
      expect(trace.callbacks).toEqual([]);
      return 'done';
    });

    expect(tracing.enabled).toBe(false);
    expect(result).toBe('done');
    await moduleRef.close();
  });

  describe('with keys, and Langfuse unreachable', () => {
    let tracing: TracingService;
    let close: () => Promise<void>;

    beforeAll(async () => {
      const built = await serviceWith({
        publicKey: 'pk-lf-test',
        secretKey: 'sk-lf-test',
        baseUrl: 'http://127.0.0.1:1',
        environment: 'test',
      });
      tracing = built.tracing;
      close = () => built.moduleRef.close();
    });

    afterAll(() => close());

    it('gives the run a trace ID and a Langfuse callback handler, and still finishes', async () => {
      const result = await tracing.traceRun(params, async (trace) => {
        expect(trace.traceId).toMatch(/^[0-9a-f]{32}$/);
        expect(trace.callbacks).toEqual([expect.any(CallbackHandler)]);
        return 'done';
      });

      expect(tracing.enabled).toBe(true);
      expect(result).toBe('done');
    });

    it('rethrows the run error', async () => {
      await expect(
        tracing.traceRun(params, async () => {
          throw new Error('step failed');
        })
      ).rejects.toThrow('step failed');
    });
  });
});
