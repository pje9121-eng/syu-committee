import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ReviewDecision } from '../../common/enums';

export class CreateReviewDto {
  @ApiProperty({ description: '리뷰를 등록할 회의록 ID' })
  @Type(() => Number)
  @IsInt()
  minuteId: number;

  @ApiProperty({ enum: ReviewDecision, description: '검토 결정' })
  @IsEnum(ReviewDecision)
  decision: ReviewDecision;

  @ApiProperty({
    required: false,
    description: '검토를 수행한 부서 ID (미제공 시 현재 사용자 부서 사용)',
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  reviewerDepartmentId?: number;

  @ApiProperty({
    required: false,
    maxLength: 1000,
    description: '검토 코멘트',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comment?: string;
}


