import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsLatitude, IsLongitude, IsOptional, IsString, MinLength } from 'class-validator';

export class UpsertVendorDto {
  @ApiProperty({ example: 'Indus Mobile Repair' })
  @IsString()
  @MinLength(2)
  businessName: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '+923001234567' })
  @IsString()
  phone: string;

  @ApiProperty({ required: false, example: 'Lahore' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ required: false, example: 'Gulberg' })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ example: 31.5204 })
  @IsLatitude()
  latitude: number;

  @ApiProperty({ example: 74.3587 })
  @IsLongitude()
  longitude: number;

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];
}
