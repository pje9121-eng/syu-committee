import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class RespondReviewRequestDto {
  @ApiProperty({ enum: ['confirmed', 'rejected'] })
  @IsEnum(['confirmed', 'rejected'])
  status: 'confirmed' | 'rejected';

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  comment?: string;
}

