import { Module } from '@nestjs/common';
import { RunsController } from './controllers/runs.controller';
import { RunExecutorService } from './services/run-executor.service';
import { RunsRepository } from './services/runs.repository';
import { RunsService } from './services/runs.service';

@Module({
  controllers: [RunsController],
  providers: [RunsRepository, RunExecutorService, RunsService],
})
export class RunsModule {}
