import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MinuteStatus } from '../../common/enums';
import { CommitteeEntity } from './committee.entity';
import { MeetingEntity } from './meeting.entity';
import { UserEntity } from './user.entity';
import { AgendaItemEntity } from './agenda-item.entity';
import { TypoCheckEntity } from './typo-check.entity';
import { MinuteReviewEntity } from './review.entity';
import { PdfTextChunkEntity } from './pdf-text-chunk.entity';
import { SearchIndexEntity } from './search-index.entity';
import { MinuteReviewerEntity } from './minute-reviewer.entity';

@Entity('minutes')
@Index(['status'])
export class MinuteEntity extends BaseEntity {
  @OneToOne(() => MeetingEntity, (meeting) => meeting.minutes, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'meeting_id' })
  meeting?: MeetingEntity;

  @ManyToOne(() => CommitteeEntity, (committee) => committee.minutes, {
    eager: false,
    onDelete: 'SET NULL',
  })
  committee?: CommitteeEntity;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'date', name: 'meeting_date' })
  meetingDate: string;

  @Column({ type: 'varchar', length: 255, name: 'pdf_path' })
  pdfPath: string;

  @ManyToOne(() => UserEntity, (user) => user.uploadedMinutes, {
    eager: false,
    onDelete: 'SET NULL',
    nullable: true,
  })
  uploadedBy?: UserEntity;

  @Column({
    type: 'enum',
    enum: MinuteStatus,
    default: MinuteStatus.UPLOADED,
  })
  status: MinuteStatus;

  @OneToMany(() => AgendaItemEntity, (agenda) => agenda.minute, {
    cascade: ['insert', 'update'],
    eager: false,
  })
  agendaItems?: AgendaItemEntity[];

  @OneToMany(() => TypoCheckEntity, (check) => check.minute)
  typoChecks?: TypoCheckEntity[];

  @OneToMany(() => MinuteReviewEntity, (review) => review.minute, {
    cascade: true,
  })
  reviews?: MinuteReviewEntity[];

  @OneToMany(() => PdfTextChunkEntity, (chunk) => chunk.minute)
  pdfChunks?: PdfTextChunkEntity[];

  @OneToMany(() => SearchIndexEntity, (searchIndex) => searchIndex.minute)
  searchIndices?: SearchIndexEntity[];

  // 열람 부서 목록
  @OneToMany(() => MinuteReviewerEntity, (reviewer) => reviewer.minute, {
    cascade: true,
  })
  reviewers?: MinuteReviewerEntity[];
}
