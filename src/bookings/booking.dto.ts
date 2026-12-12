import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type { BookingStatus } from './booking.schema.js';

export class CreateBookingDto {
  @ApiProperty()
  @IsMongoId()
  vendorId: string;

  @ApiProperty()
  @IsMongoId()
  serviceId: string;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z' })
  @IsDateString()
  startAt: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ required: false, example: 'Ahmed Khan' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  guestName?: string;

  @ApiProperty({ required: false, example: '+923001234567' })
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  guestPhone?: string;

  @ApiProperty({ required: false, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  customerLocation?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  guestSessionToken?: string;
}

export class ChangeBookingStatusDto {
  @ApiProperty({
    enum: ['Accepted', 'Rejected', 'Rescheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'],
  })
  @IsString()
  status: BookingStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  proposedStartAt?: string;
}
