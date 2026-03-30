import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { EmailStatus } from '../../common/enums';
import { DepartmentEntity } from './department.entity';
import { UserEntity } from './user.entity';

@Entity('emails_log')
export class EmailLogEntity extends BaseEntity {
  @ManyToOne(() => DepartmentEntity, (department) => department.receivedEmails, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  toDepartment?: DepartmentEntity;

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'longtext' })
  body: string;

  @ManyToOne(() => UserEntity, (user) => user.sentEmails, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  sentBy?: UserEntity;

  @Column({
    type: 'enum',
    enum: EmailStatus,
    default: EmailStatus.QUEUED,
  })
  status: EmailStatus;

  @Column({ type: 'json', name: 'meta_json', nullable: true })
  metaJson?: Record<string, unknown>;
}




