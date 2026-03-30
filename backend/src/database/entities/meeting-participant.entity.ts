import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ParticipantRole, AttendanceStatus } from '../../common/enums';
import { MeetingEntity } from './meeting.entity';
import { UserEntity } from './user.entity';

@Entity('meeting_participants')
@Unique(['meeting', 'user'])
export class MeetingParticipantEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.participants, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: ParticipantRole,
    default: ParticipantRole.MEMBER,
  })
  role: ParticipantRole;

  @Column({
    type: 'enum',
    enum: AttendanceStatus,
    default: AttendanceStatus.PENDING,
  })
  attendanceStatus: AttendanceStatus;

  @Column({ type: 'text', nullable: true })
  comment?: string; // 불참 사유 등
}
