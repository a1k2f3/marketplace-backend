import { Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { FavoritesService } from './favorites.service.js';

@ApiTags('Favorites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  list(@Req() request: { user: { id: string } }) {
    return this.favorites.list(request.user.id);
  }

  @Post(':vendorId')
  add(
    @Param('vendorId') vendorId: string,
    @Req() request: { user: { id: string } },
  ) {
    return this.favorites.add(request.user.id, vendorId);
  }

  @Delete(':vendorId')
  remove(
    @Param('vendorId') vendorId: string,
    @Req() request: { user: { id: string } },
  ) {
    return this.favorites.remove(request.user.id, vendorId);
  }
}
