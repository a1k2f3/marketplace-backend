import { Body, Controller, Get, Param, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { UpsertAvailabilityDto } from './availability.dto.js';
import { AvailabilityService } from './availability.service.js';

@ApiTags('Availability')
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Put('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  upsert(
    @Req() request: { user: { id: string } },
    @Body() dto: UpsertAvailabilityDto,
  ) {
    return this.availability.upsert(request.user.id, dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  mine(@Req() request: { user: { id: string } }) {
    return this.availability.findByUser(request.user.id);
  }

  @Get('vendor/:vendorId')
  slots(
    @Param('vendorId') vendorId: string,
    @Query('date') date: string,
    @Query('duration') duration?: string,
  ) {
    return this.availability.getSlots(
      vendorId,
      date,
      duration === undefined ? 30 : Number(duration),
    );
  }
}
