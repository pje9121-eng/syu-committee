import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCommitteeTermDto {
  @ApiProperty({
    description: '학기/기간 키 (예: 2026-1)',
    example: '2026-1',
  })
  @IsString()
  @IsNotEmpty()
  termKey: string;

  @ApiPropertyOptional({ description: '시작일 (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '종료일 (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: '활성 여부', default: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
