import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { BaseEntity } from '../../common/entities/base.entity';
import { UserRole } from '../../common/enums';
import { DepartmentEntity } from './department.entity';
import { MeetingEntity } from './meeting.entity';
import { MeetingParticipantEntity } from './meeting-participant.entity';
import { MinuteEntity } from './minute.entity';
import { EmailLogEntity } from './email-log.entity';
import { LawArticleEntity } from './law-article.entity';
import { GuidelineEntity } from './guideline.entity';

@Entity('users')
@Unique(['email'])
export class UserEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 36, name: 'auth_user_id', nullable: true })
  authUserId?: string;

  @Column({ type: 'varchar', length: 320 })
  email: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({
    type: 'varchar',
    length: 255,
    name: 'password_hash',
    nullable: true,
    select: false,
  })
  @Exclude()
  passwordHash?: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
  })
  role: UserRole;

  @ManyToOne(() => DepartmentEntity, (department) => department.users, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  department?: DepartmentEntity;

  @OneToMany(() => MeetingEntity, (meeting) => meeting.createdBy)
  createdMeetings?: MeetingEntity[];

  @OneToMany(() => MeetingParticipantEntity, (p) => p.user)
  meetingParticipations?: MeetingParticipantEntity[];

  @OneToMany(() => MinuteEntity, (minute) => minute.uploadedBy)
  uploadedMinutes?: MinuteEntity[];

  @OneToMany(() => EmailLogEntity, (email) => email.sentBy)
  sentEmails?: EmailLogEntity[];

  @OneToMany(() => LawArticleEntity, (law) => law.updatedBy)
  updatedLaws?: LawArticleEntity[];

  @OneToMany(() => GuidelineEntity, (guide) => guide.updatedBy)
  updatedGuidelines?: GuidelineEntity[];
}

