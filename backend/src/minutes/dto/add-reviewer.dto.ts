import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, ValidateNested } from 'class-validator';

export class ReviewerDto {
  @ApiProperty({ description: '부서 ID' })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  departmentId: number;

  @ApiPropertyOptional({ description: '열람 가능 페이지 시작' })
  @IsOptional()
  @Transform(({ value }) => (value ? parseInt(value, 10) : undefined))
  @IsInt()
  pageFrom?: number;

  @ApiPropertyOptional({ description: '열람 가능 페이지 끝' })
  @IsOptional()
  @Transform(({ value }) => (value ? parseInt(value, 10) : undefined))
  @IsInt()
  pageTo?: number;
}

export class AddReviewersDto {
  @ApiProperty({ description: '열람 부서 목록', type: [ReviewerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReviewerDto)
  reviewers: ReviewerDto[];
}


