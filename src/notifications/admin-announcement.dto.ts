import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateAdminAnnouncementDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  message: string;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z' })
  @IsDateString()
  scheduledAt: string;
}
