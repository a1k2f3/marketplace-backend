import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateGuestSessionDto {
  @ApiProperty({ required: false, example: 'Ahmed Khan' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false, example: '+923001234567' })
  @IsOptional()
  @Matches(/^\+[1-9]\d{7,14}$/)
  phone?: string;
}

export class RecoverGuestSessionDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  recoveryCode: string;
}
