import { TracingModule } from '@lgw/ai';
import { DbModule } from '@lgw/db';
import { AllExceptionsFilter, createLoggerParams } from '@lgw/shared/nestjs-utils';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { Env, validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { RunsModule } from './runs/runs.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createLoggerParams({
          pretty: config.get('NODE_ENV', { infer: true }) === 'development',
          level: config.get('LOG_LEVEL', { infer: true }),
        }),
    }),
    DbModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        uri: config.get('MONGODB_URI', { infer: true }),
        dbName: config.get('MONGODB_DB', { infer: true }),
      }),
    }),
    TracingModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        publicKey: config.get('LANGFUSE_PUBLIC_KEY', { infer: true }),
        secretKey: config.get('LANGFUSE_SECRET_KEY', { infer: true }),
        baseUrl: config.get('LANGFUSE_BASE_URL', { infer: true }),
        environment: config.get('NODE_ENV', { infer: true }),
      }),
    }),
    HealthModule,
    RunsModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
