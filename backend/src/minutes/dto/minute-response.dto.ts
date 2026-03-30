import { ApiProperty } from '@nestjs/swagger';
import {
  MinuteStatus,
  ReviewDecision,
  TypoCheckStatus,
} from '../../common/enums';
import { MinuteEntity } from '../../database/entities/minute.entity';
import { DepartmentEntity } from '../../database/entities/department.entity';
import { AgendaItemResponseDto } from '../../agenda-items/dto/agenda-item-response.dto';
import { MinuteTypoCheckResponseDto } from './minute-typo-response.dto';
import { MinuteReviewResponseDto } from './minute-review-response.dto';

class CommitteeSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;
}

class UserSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

class TypoSummaryDto {
  @ApiProperty()
  total: number;

  @ApiProperty()
  completed: number;

  @ApiProperty()
  queued: number;

  @ApiProperty()
  failed: number;

  @ApiProperty({ nullable: true })
  lastCheckedAt: Date | null;
}

class ReviewSummaryDto {
  @ApiProperty()
  total: number;

  @ApiProperty()
  approved: number;

  @ApiProperty()
  changesRequested: number;

  @ApiProperty({ nullable: true })
  lastDecisionAt: Date | null;
}


export class MinuteResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  title: string;

  @ApiProperty()
  meetingDate: string;

  @ApiProperty()
  pdfPath: string;

  @ApiProperty({ enum: MinuteStatus })
  status: MinuteStatus;

  @ApiProperty({ type: CommitteeSummaryDto, nullable: true })
  committee?: CommitteeSummaryDto | null;

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  uploadedBy?: UserSummaryDto | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: () => AgendaItemResponseDto, isArray: true })
  agendaItems: AgendaItemResponseDto[];

  @ApiProperty({ type: () => MinuteTypoCheckResponseDto, isArray: true })
  typoChecks: MinuteTypoCheckResponseDto[];

  @ApiProperty({ type: () => MinuteReviewResponseDto, isArray: true })
  reviews: MinuteReviewResponseDto[];

  @ApiProperty({ type: TypoSummaryDto })
  typoSummary: TypoSummaryDto;

  @ApiProperty({ type: ReviewSummaryDto })
  reviewSummary: ReviewSummaryDto;

  constructor(
    entity: MinuteEntity,
    agendaHandlingDepartments?: Map<number, DepartmentEntity[]>,
  ) {
    this.id = entity.id;
    this.title = entity.title;
    this.meetingDate = entity.meetingDate;
    this.pdfPath = entity.pdfPath;
    this.status = entity.status;
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;

    if (entity.committee) {
      this.committee = {
        id: entity.committee.id,
        name: entity.committee.name,
      };
    } else {
      this.committee = null;
    }

    if (entity.uploadedBy) {
      this.uploadedBy = {
        id: entity.uploadedBy.id,
        name: entity.uploadedBy.name,
        email: entity.uploadedBy.email,
      };
    } else {
      this.uploadedBy = null;
    }

    this.agendaItems =
      entity.agendaItems?.map((agenda) => {
        const depts = agendaHandlingDepartments?.get(agenda.id) ?? [];
        return new AgendaItemResponseDto(
          agenda,
          depts.map((d) => ({
            id: d.id,
            name: d.name,
            code: d.code ?? null,
          })),
        );
      }) ?? [];

    this.typoChecks =
      entity.typoChecks?.map(
        (check) => new MinuteTypoCheckResponseDto(check),
      ) ?? [];

    this.reviews =
      entity.reviews?.map(
        (review) => new MinuteReviewResponseDto(review),
      ) ?? [];

    this.typoSummary = buildTypoSummary(entity);
    this.reviewSummary = buildReviewSummary(entity);
  }
}

function buildTypoSummary(entity: MinuteEntity): TypoSummaryDto {
  const summary = new TypoSummaryDto();
  const checks = entity.typoChecks ?? [];
  summary.total = checks.length;
  summary.completed = 0;
  summary.queued = 0;
  summary.failed = 0;
  summary.lastCheckedAt = null;

  for (const check of checks) {
    switch (check.status) {
      case TypoCheckStatus.DONE:
        summary.completed += 1;
        break;
      case TypoCheckStatus.ERROR:
        summary.failed += 1;
        break;
      default:
        summary.queued += 1;
        break;
    }

    const timestamp = check.updatedAt ?? check.createdAt;
    if (!summary.lastCheckedAt || summary.lastCheckedAt < timestamp) {
      summary.lastCheckedAt = timestamp;
    }
  }

  return summary;
}

function buildReviewSummary(entity: MinuteEntity): ReviewSummaryDto {
  const summary = new ReviewSummaryDto();
  const reviews = entity.reviews ?? [];
  summary.total = reviews.length;
  summary.approved = 0;
  summary.changesRequested = 0;
  summary.lastDecisionAt = null;

  for (const review of reviews) {
    if (review.decision === ReviewDecision.APPROVE) {
      summary.approved += 1;
    } else if (review.decision === ReviewDecision.CHANGES_REQUESTED) {
      summary.changesRequested += 1;
    }

    const timestamp = review.updatedAt ?? review.createdAt;
    if (!summary.lastDecisionAt || summary.lastDecisionAt < timestamp) {
      summary.lastDecisionAt = timestamp;
    }
  }

  return summary;
}



