import { Body, Controller, Get, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateGuestSessionDto, RecoverGuestSessionDto } from './guest.dto.js';
import { GuestsService } from './guests.service.js';

@ApiTags('Guest Sessions')
@Controller('guests')
export class GuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Post('session')
  create(@Body() dto: CreateGuestSessionDto) {
    return this.guests.create(dto);
  }

  @Post('session/recover')
  recover(@Body() dto: RecoverGuestSessionDto) {
    return this.guests.recover(dto.recoveryCode);
  }

  @Get('session')
  getSession(@Headers('authorization') authorization?: string) {
    const token = authorization?.replace(/^Bearer\s+/i, '');
    if (!token) throw new UnauthorizedException('Guest session token is required');
    return this.guests.getSession(token);
  }
}
