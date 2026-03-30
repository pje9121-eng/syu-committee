import { ApiProperty } from '@nestjs/swagger';
import { Type as NestType } from '@nestjs/common';

export class PaginationMetaDto {
  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}

export function createPaginatedResponseDto<T>(classRef: NestType<T>) {
  class PaginatedResponseDto {
    @ApiProperty({ type: () => PaginationMetaDto })
    meta: PaginationMetaDto;

    @ApiProperty({ type: () => classRef, isArray: true })
    data: T[];
  }

  return PaginatedResponseDto;
}




