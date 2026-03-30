import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PaginationMetaDto } from '../../common/dto/paginated-response.dto';
import { GuidelineResponseDto } from './guideline-response.dto';

export class ListGuidelinesQueryDto extends PaginationQueryDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class PaginatedGuidelineResponseDto {
  @ApiProperty({ type: [GuidelineResponseDto] })
  data: GuidelineResponseDto[];

  @ApiProperty()
  meta: PaginationMetaDto;
}
