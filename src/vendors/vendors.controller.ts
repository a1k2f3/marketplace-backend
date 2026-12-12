import { BadRequestException, Body, Controller, Get, Param, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { UpsertVendorDto } from './vendor.dto.js';
import { VendorsService } from './vendors.service.js';

@ApiTags('Vendors')
@Controller('vendors')
export class VendorsController {
  constructor(private readonly vendors: VendorsService) {}

  @Get()
  findPublic(
    @Query('lat') latitude?: string,
    @Query('lng') longitude?: string,
    @Query('radius') radius?: string,
    @Query('city') city?: string,
    @Query('location') location?: string,
  ) {
    if (latitude !== undefined || longitude !== undefined) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      const meters = radius === undefined ? 25000 : Number(radius);
      if (
        !Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lng) || lng < -180 || lng > 180 ||
        !Number.isFinite(meters) || meters <= 0 || meters > 200000
      ) {
        throw new BadRequestException('Valid lat/lng and radius up to 200000 meters are required');
      }
      return this.vendors.findNearby(lat, lng, meters);
    }
    return this.vendors.findPublic(city, location);
  }

  @Put('profile/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  upsertProfile(
    @Req() request: { user: { id: string } },
    @Body() dto: UpsertVendorDto,
  ) {
    return this.vendors.upsertProfile(request.user.id, dto);
  }

  @Get('profile/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  me(@Req() request: { user: { id: string } }) {
    return this.vendors.findByUser(request.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendors.findPublicById(id);
  }
}
