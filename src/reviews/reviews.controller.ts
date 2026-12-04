import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateReviewDto } from './review.dto.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('vendor/:vendorId')
  byVendor(@Param('vendorId') vendorId: string) {
    return this.reviews.byVendor(vendorId);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  create(
    @Req() request: { user: { id: string } },
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(request.user.id, dto);
  }
}
