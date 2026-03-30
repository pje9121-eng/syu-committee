import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { MinuteEntity } from './minute.entity';
import { DepartmentEntity } from './department.entity';

export enum ReviewerStatus {
  PENDING = 'pending',      // 검토 대기
  NOTIFIED = 'notified',    // 알림 발송됨
  REVIEWING = 'reviewing',  // 검토 중
  COMPLETED = 'completed',  // 검토 완료
}

@Entity('minute_reviewers')
@Unique(['minute', 'department'])
export class MinuteReviewerEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => MinuteEntity, (minute) => minute.reviewers, {
    onDelete: 'CASCADE',
  })
  minute: MinuteEntity;

  @ManyToOne(() => DepartmentEntity, { onDelete: 'CASCADE' })
  department: DepartmentEntity;

  @Column({
    type: 'enum',
    enum: ReviewerStatus,
    default: ReviewerStatus.PENDING,
  })
  status: ReviewerStatus;

  // 해당 부서가 볼 수 있는 페이지 범위 (선택적)
  @Column({ type: 'int', nullable: true, name: 'page_from' })
  pageFrom?: number;

  @Column({ type: 'int', nullable: true, name: 'page_to' })
  pageTo?: number;

  // 알림 발송 시간
  @Column({ type: 'datetime', nullable: true, name: 'notified_at' })
  notifiedAt?: Date;

  // 검토 완료 시간
  @Column({ type: 'datetime', nullable: true, name: 'completed_at' })
  completedAt?: Date;

  // 검토 코멘트
  @Column({ type: 'text', nullable: true })
  comment?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}


