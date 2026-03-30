import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

export class ListReviewsQueryDto {
  @ApiProperty({
    required: false,
    description: '조회할 회의록 ID',
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  minuteId?: number;

  @ApiProperty({
    required: false,
    description: '검토 부서 ID',
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  reviewerDepartmentId?: number;
}


