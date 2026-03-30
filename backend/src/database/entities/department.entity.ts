import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { AgendaItemEntity } from './agenda-item.entity';
import { MinuteReviewEntity } from './review.entity';
import { EmailLogEntity } from './email-log.entity';
import { UserEntity } from './user.entity';

@Entity('departments')
export class DepartmentEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** 행정 부서 코드(표기 예: 안건제목 옆 `(부서:코드)`) — 수동 배정·표시용 */
  @Column({ type: 'varchar', length: 32, nullable: true })
  code?: string | null;

  @Column({ type: 'varchar', length: 120, name: 'email_alias', nullable: true })
  emailAlias?: string;

  @Column({ type: 'tinyint', name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => UserEntity, (user) => user.department)
  users?: UserEntity[];

  @OneToMany(() => AgendaItemEntity, (agenda) => agenda.submittingDepartment)
  submittedAgendaItems?: AgendaItemEntity[];

  @OneToMany(() => EmailLogEntity, (email) => email.toDepartment)
  receivedEmails?: EmailLogEntity[];

  @OneToMany(() => MinuteReviewEntity, (review) => review.reviewerDepartment)
  reviews?: MinuteReviewEntity[];
}




