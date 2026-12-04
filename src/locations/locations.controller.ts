import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ADMIN_ACCESS } from '../admin/admin-role.js';
import { CreateLocationDto } from './location.dto.js';
import { LocationsService } from './locations.service.js';
import { AdminListQueryDto } from '../admin/admin-list-query.dto.js';

@ApiTags('Locations')
@Controller('locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Get('admin')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  adminList(@Query() query: AdminListQueryDto) {
    return this.locations.adminList(query, query.type);
  }

  @Get()
  find(@Query('type') type?: string, @Query('parent') parent?: string) {
    return this.locations.find(type, parent);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  create(@Body() dto: CreateLocationDto) {
    return this.locations.create(dto);
  }

  @Put(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  update(@Param('id') id: string, @Body() dto: CreateLocationDto) {
    return this.locations.update(id, dto);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  archive(@Param('id') id: string) {
    return this.locations.archive(id);
  }
}
