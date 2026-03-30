import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ReviewDecision } from '../../common/enums';
import { MinuteEntity } from './minute.entity';
import { DepartmentEntity } from './department.entity';

@Entity('reviews')
@Index(['createdAt'])
export class MinuteReviewEntity extends BaseEntity {
  @ManyToOne(() => MinuteEntity, (minute) => minute.reviews, {
    onDelete: 'CASCADE',
  })
  minute: MinuteEntity;

  @ManyToOne(
    () => DepartmentEntity,
    (department) => department.reviews,
    { nullable: true, onDelete: 'SET NULL' },
  )
  reviewerDepartment?: DepartmentEntity;

  @Column({
    type: 'enum',
    enum: ReviewDecision,
  })
  decision: ReviewDecision;

  @Column({ type: 'text', nullable: true })
  comment?: string;
}




