import { DbHealthService } from '@lgw/db';
import type { HealthResponse } from '@lgw/shared/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  constructor(private readonly dbHealth: DbHealthService) {}

  /** The app's status and each service's status. Later steps add SearXNG, Crawl4AI and the rest. */
  async check(): Promise<HealthResponse> {
    const services = {
      mongodb: await this.dbHealth.check(),
    };
    const allUp = Object.values(services).every((service) => service.status === 'up');

    return {
      status: allUp ? 'ok' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      services,
    };
  }
}
