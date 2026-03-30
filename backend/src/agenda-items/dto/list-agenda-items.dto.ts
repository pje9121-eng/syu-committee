import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { createPaginatedResponseDto } from '../../common/dto/paginated-response.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AgendaItemResponseDto } from './agenda-item-response.dto';

export class ListAgendaItemsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: '회의 ID 필터' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  meetingId?: number;

  @ApiPropertyOptional({ description: '회의록 ID 필터' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  minuteId?: number;

  @ApiPropertyOptional({ description: '제출부서 ID 필터' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  submittingDepartmentId?: number;

  @ApiPropertyOptional({ description: '제목/요약 키워드 검색', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ description: '페이지 범위 시작 필터', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageFrom?: number;

  @ApiPropertyOptional({ description: '페이지 범위 종료 필터', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageTo?: number;
}

export class PaginatedAgendaItemResponseDto extends createPaginatedResponseDto(
  AgendaItemResponseDto,
) {}




