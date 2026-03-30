import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { MinuteStatus } from '../../common/enums';
import { createPaginatedResponseDto } from '../../common/dto/paginated-response.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { MinuteResponseDto } from './minute-response.dto';

export class ListMinutesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MinuteStatus, description: '회의록 상태 필터' })
  @IsOptional()
  @IsEnum(MinuteStatus)
  status?: MinuteStatus;

  @ApiPropertyOptional({ description: '위원회 ID 필터' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  committeeId?: number;

  @ApiPropertyOptional({ description: '업로더 사용자 ID 필터' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  uploadedById?: number;

  @ApiPropertyOptional({ description: '회의 제목/키워드 검색', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ description: '회의 시작일 (>=)', example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  meetingDateFrom?: string;

  @ApiPropertyOptional({ description: '회의 종료일 (<=)', example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  meetingDateTo?: string;

  @ApiPropertyOptional({
    description: '최신 업로드 우선 정렬 여부',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return true;
    if (value === 'false') return false;
    if (value === 'true') return true;
    return Boolean(value);
  })
  sortByLatest?: boolean;
}

export class PaginatedMinuteResponseDto extends createPaginatedResponseDto(
  MinuteResponseDto,
) {}




