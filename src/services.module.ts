import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PopularSearch, PopularSearchSchema } from './services/popular-search.schema.js';
import { MarketplaceService, MarketplaceServiceSchema } from './services/service.schema.js';
import { ServicesController } from './services/services.controller.js';
import { ServicesService } from './services/services.service.js';
import { VendorsModule } from './vendors.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MarketplaceService.name, schema: MarketplaceServiceSchema },
      { name: PopularSearch.name, schema: PopularSearchSchema },
    ]),
    VendorsModule,
  ],
  controllers: [ServicesController],
  providers: [ServicesService],
  exports: [ServicesService],
})
export class ServicesModule {}
