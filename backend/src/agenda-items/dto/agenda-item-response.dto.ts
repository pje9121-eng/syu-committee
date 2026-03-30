import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AgendaItemEntity, AgendaContent } from '../../database/entities/agenda-item.entity';
import { AgendaStatus, AgendaType } from '../../common/enums';

class MinuteSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  title: string;
}

class DepartmentSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true, description: '부서 코드' })
  code?: string | null;
}

class HandlingDepartmentSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  code?: string | null;
}

class UserSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

class MeetingSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  title: string;
}

class AmendmentParentSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: AgendaStatus })
  status: AgendaStatus;
}

export class AgendaItemResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty({ type: MeetingSummaryDto, nullable: true })
  meeting?: MeetingSummaryDto | null;

  @ApiProperty()
  title: string;

  @ApiProperty({ nullable: true })
  pageFrom?: number | null;

  @ApiProperty({ nullable: true })
  pageTo?: number | null;

  @ApiProperty({ enum: AgendaType })
  type: AgendaType;

  @ApiProperty({ enum: AgendaStatus })
  status: AgendaStatus;

  @ApiPropertyOptional({ description: '안건 콘텐츠 JSON' })
  contentJson?: AgendaContent | null;

  @ApiPropertyOptional({ description: '안건 PDF 경로' })
  pdfPath?: string | null;

  @ApiProperty()
  orderNum: number;

  @ApiPropertyOptional({ description: '찬성 수' })
  voteApproved?: number;

  @ApiPropertyOptional({ description: '반대 수' })
  voteRejected?: number;

  @ApiPropertyOptional({ description: '기권 수' })
  voteAbstained?: number;

  @ApiPropertyOptional({ description: '의결 결과 메모' })
  voteNote?: string | null;

  @ApiPropertyOptional({ description: '의결 일시' })
  votedAt?: Date | null;

  @ApiProperty({ type: MinuteSummaryDto, nullable: true })
  minute?: MinuteSummaryDto | null;

  @ApiProperty({ type: DepartmentSummaryDto, nullable: true })
  submittingDepartment?: DepartmentSummaryDto | null;

  @ApiPropertyOptional({
    type: [HandlingDepartmentSummaryDto],
    description: '안건 담당(협조) 부서',
  })
  handlingDepartments?: HandlingDepartmentSummaryDto[];

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  createdBy?: UserSummaryDto | null;

  @ApiPropertyOptional({
    type: UserSummaryDto,
    nullable: true,
    description:
      '표시용 안건 작성자. 수정결의안이면 원안건(첫 승인안) 작성자, 그 외에는 createdBy와 동일',
  })
  displayAuthor?: UserSummaryDto | null;

  @ApiPropertyOptional({ nullable: true, description: '제출 일시' })
  submittedAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, description: '승인 일시' })
  approvedAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, description: '반려/수정요청 사유' })
  rejectionReason?: string | null;

  @ApiPropertyOptional({ description: '원안건 ID(수정결의안일 때)' })
  amendmentOfId?: number | null;

  @ApiPropertyOptional({ description: '수정결의 차수' })
  amendmentSequence?: number;

  @ApiPropertyOptional({ description: '수정 사유' })
  amendmentReason?: string | null;

  @ApiPropertyOptional({ type: AmendmentParentSummaryDto, nullable: true })
  amendmentOf?: AmendmentParentSummaryDto | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(
    entity: AgendaItemEntity,
    handlingDepartmentSummaries: HandlingDepartmentSummaryDto[] = [],
  ) {
    this.id = entity.id;
    this.meeting = entity.meeting
      ? { id: entity.meeting.id, title: entity.meeting.title }
      : null;
    this.title = entity.title;
    this.pageFrom = entity.pageFrom ?? null;
    this.pageTo = entity.pageTo ?? null;
    this.type = entity.type ?? AgendaType.FILE;
    this.status = entity.status ?? AgendaStatus.DRAFT;
    this.contentJson = entity.contentJson ?? null;
    this.pdfPath = entity.pdfPath ?? null;
    this.orderNum = entity.orderNum ?? 0;
    this.voteApproved = entity.voteApproved ?? 0;
    this.voteRejected = entity.voteRejected ?? 0;
    this.voteAbstained = entity.voteAbstained ?? 0;
    this.voteNote = entity.voteNote ?? null;
    this.votedAt = entity.votedAt ?? null;
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;

    this.minute = entity.minute
      ? {
          id: entity.minute.id,
          title: entity.minute.title,
        }
      : null;

    if (entity.submittingDepartment) {
      this.submittingDepartment = {
        id: entity.submittingDepartment.id,
        name: entity.submittingDepartment.name,
        code: entity.submittingDepartment.code ?? null,
      };
    } else {
      this.submittingDepartment = null;
    }

    this.handlingDepartments = handlingDepartmentSummaries.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code ?? null,
    }));

    if (entity.createdBy) {
      this.createdBy = {
        id: entity.createdBy.id,
        name: entity.createdBy.name,
        email: entity.createdBy.email,
      };
    } else {
      this.createdBy = null;
    }

    const originalWriter = entity.amendmentOf?.createdBy;
    if (originalWriter) {
      this.displayAuthor = {
        id: originalWriter.id,
        name: originalWriter.name,
        email: originalWriter.email,
      };
    } else if (entity.createdBy) {
      this.displayAuthor = {
        id: entity.createdBy.id,
        name: entity.createdBy.name,
        email: entity.createdBy.email,
      };
    } else {
      this.displayAuthor = null;
    }

    this.submittedAt = entity.submittedAt ?? null;
    this.approvedAt = entity.approvedAt ?? null;
    this.rejectionReason = entity.rejectionReason ?? null;

    this.amendmentOfId = entity.amendmentOfId ?? null;
    this.amendmentSequence = entity.amendmentSequence ?? undefined;
    this.amendmentReason = entity.amendmentReason ?? null;
    this.amendmentOf = entity.amendmentOf
      ? {
          id: entity.amendmentOf.id,
          title: entity.amendmentOf.title,
          status: entity.amendmentOf.status,
        }
      : null;
  }
}
