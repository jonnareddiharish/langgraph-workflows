import type { Callbacks } from '@langchain/core/callbacks/manager';
import { CallbackHandler } from '@langfuse/langchain';
import { LangfuseSpanProcessor } from '@langfuse/otel';
import { startActiveObservation } from '@langfuse/tracing';
import { Inject, Injectable, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { PinoLogger } from 'nestjs-pino';
import { TRACING_OPTIONS } from './tracing.constants';

export interface TracingOptions {
  /** Both keys and the URL are needed; without them tracing is off and runs still work. */
  publicKey?: string;
  secretKey?: string;
  baseUrl: string;
  /** Shown in Langfuse as the environment, such as "development". */
  environment: string;
}

export interface RunTrace {
  /** The Langfuse trace ID, or undefined when tracing is off. */
  traceId?: string;
  /** Pass these to the graph, so every node and model call lands in this trace. */
  callbacks: Callbacks;
}

export interface TraceRunParams {
  name: string;
  /** Groups the run's traces in Langfuse; the run ID. */
  sessionId: string;
  input: unknown;
  metadata: Record<string, unknown>;
}

/**
 * Langfuse tracing (CLAUDE.md, "Langfuse"): OpenTelemetry is started once with Langfuse's
 * span processor; each run is one trace, with a root observation and a CallbackHandler
 * inside it, and the spans are flushed when the run ends.
 */
@Injectable()
export class TracingService implements OnModuleInit, OnApplicationShutdown {
  private provider?: NodeTracerProvider;
  private processor?: LangfuseSpanProcessor;

  constructor(
    @Inject(TRACING_OPTIONS) private readonly options: TracingOptions,
    private readonly logger: PinoLogger
  ) {
    this.logger.setContext(TracingService.name);
  }

  get enabled(): boolean {
    return this.provider !== undefined;
  }

  onModuleInit(): void {
    const { publicKey, secretKey, baseUrl, environment } = this.options;
    if (!publicKey || !secretKey) {
      this.logger.warn(
        { baseUrl },
        'Langfuse tracing is off: set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY to turn it on'
      );
      return;
    }
    this.processor = new LangfuseSpanProcessor({ publicKey, secretKey, baseUrl, environment });
    this.provider = new NodeTracerProvider({ spanProcessors: [this.processor] });
    this.provider.register();
    this.logger.info({ baseUrl, environment }, 'Langfuse tracing is on');
  }

  /** Runs `fn` inside one Langfuse trace and flushes the trace when it ends. */
  async traceRun<T>(params: TraceRunParams, fn: (trace: RunTrace) => Promise<T>): Promise<T> {
    if (!this.enabled) {
      return fn({ callbacks: [] });
    }

    try {
      return await startActiveObservation(params.name, async (root) => {
        root.update({ input: params.input, metadata: params.metadata });
        const handler = new CallbackHandler({
          sessionId: params.sessionId,
          traceMetadata: params.metadata,
        });
        try {
          const result = await fn({ traceId: root.traceId, callbacks: [handler] });
          root.update({ output: result });
          return result;
        } catch (error) {
          root.update({
            level: 'ERROR',
            statusMessage: error instanceof Error ? error.message : String(error),
          });
          throw error;
        }
      });
    } finally {
      await this.flush();
    }
  }

  /** Sends what is buffered. A Langfuse outage is logged, never thrown into a run. */
  async flush(): Promise<void> {
    try {
      await this.processor?.forceFlush();
    } catch (error) {
      this.logger.warn({ err: error }, 'Could not flush traces to Langfuse');
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.flush();
    await this.provider?.shutdown();
  }
}
