import { ApiProperty } from '@nestjs/swagger';
import { ReviewDecision } from '../../common/enums';
import { MinuteReviewEntity } from '../../database/entities/review.entity';

class ReviewerDepartmentDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;
}

export class MinuteReviewResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty({ enum: ReviewDecision })
  decision: ReviewDecision;

  @ApiProperty({ nullable: true })
  comment?: string | null;

  @ApiProperty({ type: ReviewerDepartmentDto, nullable: true })
  reviewerDepartment?: ReviewerDepartmentDto | null;

  @ApiProperty()
  createdAt: Date;

  constructor(entity: MinuteReviewEntity) {
    this.id = entity.id;
    this.decision = entity.decision;
    this.comment = entity.comment ?? null;
    this.createdAt = entity.createdAt;
    this.reviewerDepartment = entity.reviewerDepartment
      ? {
          id: entity.reviewerDepartment.id,
          name: entity.reviewerDepartment.name,
        }
      : null;
  }
}



