import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GuestSession, GuestSessionSchema } from './guests/guest-session.schema.js';
import { GuestsController } from './guests/guests.controller.js';
import { GuestsService } from './guests/guests.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GuestSession.name, schema: GuestSessionSchema },
    ]),
  ],
  controllers: [GuestsController],
  providers: [GuestsService],
  exports: [GuestsService],
})
export class GuestsModule {}
