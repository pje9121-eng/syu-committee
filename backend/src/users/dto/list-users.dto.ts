import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '../../common/enums';
import { createPaginatedResponseDto } from '../../common/dto/paginated-response.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserResponseDto } from './user-response.dto';

export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: '부서 ID' })
  @IsOptional()
  @Type(() => Number)
  departmentId?: number;
}

export class PaginatedUserResponseDto extends createPaginatedResponseDto(
  UserResponseDto,
) {}



