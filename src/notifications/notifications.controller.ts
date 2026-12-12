import {
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { GuestsService } from '../guests/guests.service.js';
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

@ApiTags('Guest Notifications')
@Controller('guest-notifications')
export class GuestNotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly guests: GuestsService,
  ) {}

  @Get()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async mine(@Headers('x-guest-session') guestToken?: string) {
    if (!guestToken) throw new UnauthorizedException('Guest session token is required');
    const guest = await this.guests.resolve(guestToken);
    return this.notifications.forGuest(guest.id);
  }
}
