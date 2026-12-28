import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  SecurityKernelAuthGuard,
  RequireSecurityPermission,
} from '../security/security-kernel-auth.guard';
import { ModelRadarService } from './model-radar.service';

@UseGuards(SecurityKernelAuthGuard)
@Controller('jarbees/radar/models')
export class ModelRadarController {
  constructor(private readonly radar: ModelRadarService) {}
  @Get()
  @RequireSecurityPermission({ level: 1, requiredScope: 'jarbees:read' })
  async report() {
    const { at, changes, shortlist } = await this.radar.read();
    return { at, changes, shortlist };
  }
  @Post('scan')
  @RequireSecurityPermission({ level: 2, requiredScope: 'jarbees:mutate' })
  async scan() {
    const { at, changes, shortlist } = await this.radar.scan(true);
    return { at, changes, shortlist };
  }
}
