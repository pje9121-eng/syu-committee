import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateMinuteAgendaItemDto {
  @ApiProperty({ description: '안건 제목', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ description: '제출 부서 ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  submittingDepartmentId?: number;

  @ApiPropertyOptional({ description: 'PDF 페이지 시작', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageFrom?: number;

  @ApiPropertyOptional({ description: 'PDF 페이지 종료', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageTo?: number;
}



