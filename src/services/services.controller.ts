import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CreateServiceDto } from './service.dto.js';
import { ServicesService } from './services.service.js';

@ApiTags('Services')
@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  search(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('city') city?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('lat') latitude?: string,
    @Query('lng') longitude?: string,
    @Query('radius') radius?: string,
    @Query('sort') sort?: string,
    @Query('vendorId') vendorId?: string,
  ) {
    return this.services.search({
      q, category, city, minPrice, maxPrice, latitude, longitude, radius, sort, vendorId,
    });
  }

  @Get('popular-searches')
  popularSearches() {
    return this.services.findPopularSearches();
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  create(
    @Req() request: { user: { id: string } },
    @Body() dto: CreateServiceDto,
  ) {
    return this.services.create(request.user.id, dto);
  }

  @Put(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  update(
    @Req() request: { user: { id: string } },
    @Param('id') id: string,
    @Body() dto: CreateServiceDto,
  ) {
    return this.services.update(request.user.id, id, dto);
  }

  @Get('vendor/me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  vendorServices(@Req() request: { user: { id: string } }) {
    return this.services.findByVendorUser(request.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.services.findPublicById(id);
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  changeStatus(
    @Req() request: { user: { id: string } },
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.services.changeStatus(request.user.id, id, body.isActive);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor')
  remove(@Req() request: { user: { id: string } }, @Param('id') id: string) {
    return this.services.changeStatus(request.user.id, id, false);
  }
}
