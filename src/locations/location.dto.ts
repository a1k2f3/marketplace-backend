import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateLocationDto {
  @ApiProperty({ enum: ['city', 'area'] })
  @IsIn(['city', 'area'])
  type: 'city' | 'area';

  @ApiProperty({ example: 'Lahore' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ required: false, description: 'Required for areas' })
  @IsOptional()
  @IsMongoId()
  parent?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
