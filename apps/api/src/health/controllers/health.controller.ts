import type { HealthResponse } from '@lgw/shared/types';
import { Controller, Get } from '@nestjs/common';
import { HealthService } from '../services/health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Always 200, so you can read which service is down; see `status` and `services`. */
  @Get()
  check(): Promise<HealthResponse> {
    return this.health.check();
  }
}
