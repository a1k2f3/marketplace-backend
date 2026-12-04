import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { VendorProfile, VendorDocument } from '../vendors/vendor.schema.js';
import { Favorite, FavoriteDocument } from './favorite.schema.js';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(Favorite.name) private readonly favorites: Model<FavoriteDocument>,
    @InjectModel(VendorProfile.name) private readonly vendors: Model<VendorDocument>,
  ) {}

  list(userId: string) {
    return this.favorites
      .find({ user: new Types.ObjectId(userId) })
      .populate({ path: 'vendor', match: { approvalStatus: 'Approved' } })
      .sort({ createdAt: -1 });
  }

  async add(userId: string, vendorId: string) {
    if (!Types.ObjectId.isValid(vendorId)) {
      throw new BadRequestException('vendor ID is invalid');
    }
    const vendor = await this.vendors.findOne({ _id: vendorId, approvalStatus: 'Approved' });
    if (!vendor) throw new NotFoundException('Vendor was not found');
    await this.favorites.updateOne(
      { user: new Types.ObjectId(userId), vendor: vendor._id },
      { $setOnInsert: { user: new Types.ObjectId(userId), vendor: vendor._id } },
      { upsert: true },
    );
    return { vendorId, saved: true };
  }

  async remove(userId: string, vendorId: string) {
    if (!Types.ObjectId.isValid(vendorId)) {
      throw new BadRequestException('vendor ID is invalid');
    }
    await this.favorites.deleteOne({
      user: new Types.ObjectId(userId),
      vendor: new Types.ObjectId(vendorId),
    });
    return { vendorId, saved: false };
  }
}
