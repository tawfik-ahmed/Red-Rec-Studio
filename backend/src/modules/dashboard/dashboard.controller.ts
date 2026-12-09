import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { DashboardService } from './dashboard.service';
import { AuthenticatedRequest } from '../auth/auth.guard';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/models/user.schema';

@Controller()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('health')
  health() {
    return { ok: true, db: 'mongodb', timestamp: new Date().toISOString() };
  }

  @Get('app/brand-assets')
  getBrandAssets() {
    return this.dashboardService.getBrandAssets();
  }

  @Get('snapshot')
  getSnapshot(
    @Query('month') month: string | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.dashboardService.getSnapshot(month, request.user);
  }

  @Roles(UserRole.ADMIN)
  @Get('backup/export')
  async exportBackup(@Res() response: Response) {
    const data = await this.dashboardService.exportBackup();
    const stamp = new Date().toISOString().slice(0, 10);
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="redrec-backup-${stamp}.json"`,
    );
    response.send(JSON.stringify(data, null, 2));
  }
}
