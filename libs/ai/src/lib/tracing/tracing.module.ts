import { DynamicModule, Global, InjectionToken, Module, ModuleMetadata } from '@nestjs/common';
import { TRACING_OPTIONS } from './tracing.constants';
import { type TracingOptions, TracingService } from './tracing.service';

export interface TracingModuleAsyncOptions {
  imports?: ModuleMetadata['imports'];
  inject?: InjectionToken[];
  useFactory: (...args: never[]) => TracingOptions | Promise<TracingOptions>;
}

@Global()
@Module({})
// biome-ignore lint/complexity/noStaticOnlyClass: NestJS dynamic modules are classes with a static forRootAsync.
export class TracingModule {
  static forRootAsync(options: TracingModuleAsyncOptions): DynamicModule {
    return {
      module: TracingModule,
      imports: options.imports ?? [],
      providers: [
        { provide: TRACING_OPTIONS, inject: options.inject ?? [], useFactory: options.useFactory },
        TracingService,
      ],
      exports: [TracingService],
    };
  }
}
