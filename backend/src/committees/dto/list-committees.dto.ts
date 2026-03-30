import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { createPaginatedResponseDto } from '../../common/dto/paginated-response.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { CommitteeResponseDto } from './committee-response.dto';

export class ListCommitteesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: '활성 위원회만 필터링',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}

export class PaginatedCommitteeResponseDto extends createPaginatedResponseDto(
  CommitteeResponseDto,
) {}




