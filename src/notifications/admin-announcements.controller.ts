import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ADMIN_ACCESS } from '../admin/admin-role.js';
import { AdminListQueryDto } from '../admin/admin-list-query.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CreateAdminAnnouncementDto } from './admin-announcement.dto.js';
import { AdminAnnouncementsService } from './admin-announcements.service.js';

@ApiTags('Admin announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ADMIN_ACCESS.operations)
@Controller('admin/announcements')
export class AdminAnnouncementsController {
  constructor(private readonly announcements: AdminAnnouncementsService) {}

  @Get()
  list(@Query() query: AdminListQueryDto) {
    return this.announcements.list(query);
  }

  @Post()
  create(
    @Body() dto: CreateAdminAnnouncementDto,
    @Req() request: { user: { id: string } },
  ) {
    return this.announcements.create(dto, request.user.id);
  }
}
