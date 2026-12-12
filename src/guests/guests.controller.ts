import { Body, Controller, Get, Headers, Patch, Post, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CreateGuestSessionDto,
  RecoverGuestSessionDto,
  UpdateGuestIdentityDto,
} from './guest.dto.js';
import { GuestsService } from './guests.service.js';

@ApiTags('Guest Sessions')
@Controller('guests')
export class GuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Post('session')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(@Body() dto: CreateGuestSessionDto) {
    return this.guests.create(dto);
  }

  @Post('session/recover')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  recover(@Body() dto: RecoverGuestSessionDto) {
    return this.guests.recover(dto.recoveryCode);
  }

  @Get('session')
  getSession(@Headers('authorization') authorization?: string) {
    const token = authorization?.replace(/^Bearer\s+/i, '');
    if (!token) throw new UnauthorizedException('Guest session token is required');
    return this.guests.getSession(token);
  }

  @Patch('session')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  updateIdentity(
    @Headers('x-guest-session') token: string,
    @Body() dto: UpdateGuestIdentityDto,
  ) {
    if (!token) throw new UnauthorizedException('Guest session token is required');
    return this.guests.updateIdentity(token, dto);
  }
}
