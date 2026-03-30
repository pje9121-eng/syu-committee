import { ApiProperty } from '@nestjs/swagger';
import { MinuteReviewerEntity, ReviewerStatus } from '../../database/entities/minute-reviewer.entity';

class DepartmentSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;
}

export class ReviewerResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty({ type: DepartmentSummaryDto })
  department: DepartmentSummaryDto;

  @ApiProperty({ enum: ReviewerStatus })
  status: ReviewerStatus;

  @ApiProperty({ nullable: true })
  pageFrom?: number | null;

  @ApiProperty({ nullable: true })
  pageTo?: number | null;

  @ApiProperty({ nullable: true })
  notifiedAt?: Date | null;

  @ApiProperty({ nullable: true })
  completedAt?: Date | null;

  @ApiProperty({ nullable: true })
  comment?: string | null;

  @ApiProperty()
  createdAt: Date;

  constructor(entity: MinuteReviewerEntity) {
    this.id = entity.id;
    this.department = {
      id: entity.department.id,
      name: entity.department.name,
    };
    this.status = entity.status;
    this.pageFrom = entity.pageFrom ?? null;
    this.pageTo = entity.pageTo ?? null;
    this.notifiedAt = entity.notifiedAt ?? null;
    this.completedAt = entity.completedAt ?? null;
    this.comment = entity.comment ?? null;
    this.createdAt = entity.createdAt;
  }
}


