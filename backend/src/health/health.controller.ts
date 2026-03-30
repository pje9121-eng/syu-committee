import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('health/ping')
  async ping() {
    const dbStatus = await this.healthService.checkDatabase();

    return {
      status: 'ok',
      database: dbStatus ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    };
  }
}




