import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { createPaginatedResponseDto } from '../../common/dto/paginated-response.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { DepartmentResponseDto } from './department-response.dto';

export class ListDepartmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: '활성 부서만 필터링',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}

export class PaginatedDepartmentResponseDto extends createPaginatedResponseDto(
  DepartmentResponseDto,
) {}




