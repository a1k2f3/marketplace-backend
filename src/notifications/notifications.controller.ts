import { Controller, Get, Patch, Param, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  mine(@Req() request: { user: { id: string } }) {
    return this.notifications.forUser(request.user.id);
  }

  @Patch(':id/read')
  markRead(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
  ) {
    return this.notifications.markRead(id, request.user.id);
  }
}
