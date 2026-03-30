import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { AgendaStatus, AgendaType } from '../../common/enums';
import { MeetingEntity } from './meeting.entity';
import { MinuteEntity } from './minute.entity';
import { DepartmentEntity } from './department.entity';
import { UserEntity } from './user.entity';
import { SearchIndexEntity } from './search-index.entity';
import { AgendaReviewRequestEntity } from './agenda-review-request.entity';

// 안건 콘텐츠 JSON 타입 정의
export interface AgendaCell {
  text: string;
  rowSpan?: number;
  colSpan?: number;
  align?: 'left' | 'center' | 'right';
  isHeader?: boolean;
  headerSubtext?: string;
  bold?: boolean;
  merged?: boolean;
  rowTone?: 'selected' | 'neutral';
  /** SUM_COL | DATE_RANGE */
  formula?: string;
  dateStart?: string;
  dateEnd?: string;
  scheduleKind?: 'day' | 'range';
  timeStart?: string;
  timeEnd?: string;
  /** 견적표 금액 열: PDF 스타일용 */
  columnKind?: 'money';
}

export interface AgendaTableBlock {
  type: 'table';
  caption?: string;
  columns: number;
  rows: AgendaCell[][];
}

export interface AgendaParagraphBlock {
  type: 'paragraph';
  text: string;
}

export type AgendaBlock = AgendaParagraphBlock | AgendaTableBlock;

export interface AgendaContent {
  blocks: AgendaBlock[];
  /** 섹션 편집기 데이터(optional, 직접작성 안건) */
  sections?: unknown[];
}

@Entity('agenda_items')
export class AgendaItemEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  meeting: MeetingEntity;

  @ManyToOne(() => MinuteEntity, (minute) => minute.agendaItems, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  minute?: MinuteEntity;

  @ManyToOne(
    () => DepartmentEntity,
    (department) => department.submittedAgendaItems,
    {
      onDelete: 'SET NULL',
      nullable: true,
    },
  )
  submittingDepartment?: DepartmentEntity;

  /** 안건 담당(검토·협조) 부서 ID 배열 (조인 테이블 없이 저장) */
  @Column({ type: 'json', name: 'handling_department_ids', nullable: true })
  handlingDepartmentIds?: number[] | null;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'createdById' })
  createdBy: UserEntity;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({ type: 'int', name: 'page_from', nullable: true })
  pageFrom?: number;

  @Column({ type: 'int', name: 'page_to', nullable: true })
  pageTo?: number;

  // 새로 추가된 필드들
  @Column({
    type: 'enum',
    enum: AgendaType,
    default: AgendaType.FILE,
  })
  type: AgendaType;

  @Column({
    type: 'enum',
    enum: AgendaStatus,
    default: AgendaStatus.DRAFT,
  })
  status: AgendaStatus;

  @Column({ type: 'json', name: 'content_json', nullable: true })
  contentJson?: AgendaContent;

  @Column({ type: 'varchar', length: 500, name: 'pdf_path', nullable: true })
  pdfPath?: string;

  @Column({ type: 'int', name: 'order_num', default: 0 })
  orderNum: number;

  // 의결 결과
  @Column({ type: 'int', name: 'vote_approved', default: 0 })
  voteApproved: number; // 찬성 수

  @Column({ type: 'int', name: 'vote_rejected', default: 0 })
  voteRejected: number; // 반대 수

  @Column({ type: 'int', name: 'vote_abstained', default: 0 })
  voteAbstained: number; // 기권 수

  @Column({ type: 'text', name: 'vote_note', nullable: true })
  voteNote?: string; // 의결 결과 메모

  @Column({ type: 'datetime', name: 'voted_at', nullable: true })
  votedAt?: Date; // 의결 일시

  @Column({ type: 'text', name: 'rejection_reason', nullable: true })
  rejectionReason?: string; // 반려/수정요청 사유

  @Column({ type: 'datetime', name: 'submitted_at', nullable: true })
  submittedAt?: Date; // 제출 일시

  @Column({ type: 'datetime', name: 'approved_at', nullable: true })
  approvedAt?: Date; // 승인 일시

  /** 원안건(승인된 안건) ID — 설정 시 이 행은 수정결의안 */
  @Column({ name: 'amendment_of_id', nullable: true })
  amendmentOfId?: number | null;

  @ManyToOne(() => AgendaItemEntity, (a) => a.amendmentChildren, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'amendment_of_id' })
  amendmentOf?: AgendaItemEntity | null;

  @OneToMany(() => AgendaItemEntity, (a) => a.amendmentOf)
  amendmentChildren?: AgendaItemEntity[];

  @Column({ name: 'amendment_sequence', type: 'int', default: 1 })
  amendmentSequence: number;

  @Column({ name: 'amendment_reason', type: 'text', nullable: true })
  amendmentReason?: string | null;

  @OneToMany(() => SearchIndexEntity, (searchIndex) => searchIndex.agendaItem)
  searchIndices?: SearchIndexEntity[];

  @OneToMany(() => AgendaReviewRequestEntity, (request) => request.agenda)
  reviewRequests?: AgendaReviewRequestEntity[];
}
