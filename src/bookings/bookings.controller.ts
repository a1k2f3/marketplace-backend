import { Body, Controller, Get, Headers, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ChangeBookingStatusDto, CreateBookingDto } from './booking.dto.js';
import { BookingsService } from './bookings.service.js';

@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(
    @Body() dto: CreateBookingDto,
    @Headers('authorization') authorization?: string,
  ) {
    return this.bookings.create(dto, authorization);
  }

  @Get('reference/:reference')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  findByReference(
    @Param('reference') reference: string,
    @Headers('x-guest-session') guestSessionToken?: string,
  ) {
    return this.bookings.findByReference(reference, guestSessionToken);
  }

  @Patch('reference/:reference/cancel')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  cancelGuest(
    @Param('reference') reference: string,
    @Headers('x-guest-session') guestSessionToken?: string,
  ) {
    return this.bookings.cancelGuestBooking(reference, guestSessionToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@Req() request: { user: { id: string } }) {
    return this.bookings.findForCustomer(request.user.id);
  }

  @Get('vendor/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  vendorMine(@Req() request: { user: { id: string } }) {
    return this.bookings.findForVendor(request.user.id);
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  changeStatus(
    @Param('id') id: string,
    @Req() request: { user: { id: string; roles: string[] } },
    @Body() dto: ChangeBookingStatusDto,
  ) {
    return this.bookings.changeStatus(id, request.user, dto);
  }
}
