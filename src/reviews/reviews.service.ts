import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Booking, BookingDocument } from '../bookings/booking.schema.js';
import { Review, ReviewDocument } from './review.schema.js';
import { CreateReviewDto } from './review.dto.js';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private readonly reviews: Model<ReviewDocument>,
    @InjectModel(Booking.name) private readonly bookings: Model<BookingDocument>,
  ) {}

  async byVendor(vendorId: string) {
    return this.reviews
      .find({ vendor: vendorId, moderationStatus: 'visible' })
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(100);
  }

  async create(userId: string, dto: CreateReviewDto) {
    const booking = await this.bookings.findById(dto.bookingId);
    if (!booking) throw new NotFoundException('Booking was not found');
    if (booking.customer?.toString() !== userId) {
      throw new ForbiddenException('Only the booking customer can review');
    }
    if (booking.status !== 'Completed') {
      throw new ForbiddenException('Only completed bookings can be reviewed');
    }
    if (await this.reviews.exists({ booking: booking._id })) {
      throw new ConflictException('This booking already has a review');
    }
    let review: ReviewDocument;
    try {
      review = await this.reviews.create({
        booking: booking._id,
        customer: new Types.ObjectId(userId),
        vendor: booking.vendor,
        rating: dto.rating,
        comment: dto.comment,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('This booking already has a review');
      }
      throw error;
    }
    const [stats] = await this.reviews.aggregate([
      { $match: { vendor: booking.vendor, moderationStatus: 'visible' } },
      { $group: { _id: '$vendor', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
    ]);
    await this.bookings.db
      .collection('vendors')
      .updateOne(
        { _id: booking.vendor },
        {
          $set: {
            averageRating: stats?.averageRating ?? 0,
            reviewCount: stats?.reviewCount ?? 0,
          },
        },
      );
    return review;
  }
}
