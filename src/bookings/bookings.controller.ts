import { Body, Controller, Get, Headers, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
  create(
    @Body() dto: CreateBookingDto,
    @Headers('authorization') authorization?: string,
  ) {
    return this.bookings.create(dto, authorization);
  }

  @Get('reference/:reference')
  findByReference(
    @Param('reference') reference: string,
    @Headers('x-guest-session') guestSessionToken?: string,
  ) {
    return this.bookings.findByReference(reference, guestSessionToken);
  }

  @Patch('reference/:reference/cancel')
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
