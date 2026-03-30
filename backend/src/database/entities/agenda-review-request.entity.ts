import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ReviewRequestStatus } from '../../common/enums';
import { AgendaItemEntity } from './agenda-item.entity';
import { UserEntity } from './user.entity';
import { DepartmentEntity } from './department.entity';

@Entity('agenda_review_requests')
export class AgendaReviewRequestEntity extends BaseEntity {
  @ManyToOne(() => AgendaItemEntity, (agenda) => agenda.reviewRequests, {
    onDelete: 'CASCADE',
  })
  agenda: AgendaItemEntity;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  fromUser?: UserEntity;

  @ManyToOne(() => DepartmentEntity, { onDelete: 'CASCADE' })
  toDepartment: DepartmentEntity;

  @Column({ type: 'text', nullable: true })
  message?: string;

  @Column({
    type: 'enum',
    enum: ReviewRequestStatus,
    default: ReviewRequestStatus.REQUESTED,
  })
  status: ReviewRequestStatus;

  @Column({ type: 'datetime', name: 'requested_at', default: () => 'CURRENT_TIMESTAMP' })
  requestedAt: Date;

  @Column({ type: 'datetime', name: 'responded_at', nullable: true })
  respondedAt?: Date;

  @Column({ type: 'text', name: 'response_comment', nullable: true })
  responseComment?: string;
}

