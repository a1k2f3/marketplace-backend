import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth.module.js';
import { UsersModule } from './users.module.js';
import { VendorsModule } from './vendors.module.js';
import { ServicesModule } from './services.module.js';
import { CategoriesModule } from './categories.module.js';
import { BookingsModule } from './bookings.module.js';
import { AvailabilityModule } from './availability.module.js';
import { LocationsModule } from './locations.module.js';
import { ChatModule } from './chat.module.js';
import { NotificationsModule } from './notifications.module.js';
import { ReviewsModule } from './reviews.module.js';
import { FavoritesModule } from './favorites.module.js';
import { UploadsModule } from './uploads.module.js';
import { AdminModule } from './admin.module.js';
import { GuestsModule } from './guests.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri:
          config.get<string>('MONGODB_URI') ??
          'mongodb://127.0.0.1:27017/indusx-marketplace',
      }),
    }),
    AuthModule,
    UsersModule,
    VendorsModule,
    ServicesModule,
    CategoriesModule,
    BookingsModule,
    AvailabilityModule,
    LocationsModule,
    ChatModule,
    NotificationsModule,
    ReviewsModule,
    FavoritesModule,
    UploadsModule,
    AdminModule,
    GuestsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
