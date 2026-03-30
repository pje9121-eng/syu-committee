import { Column, Entity, ManyToOne, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MeetingStatus } from '../../common/enums';
import { UserEntity } from './user.entity';
import { CommitteeEntity } from './committee.entity';
import { MeetingParticipantEntity } from './meeting-participant.entity';
import { AgendaItemEntity } from './agenda-item.entity';
import { MinuteEntity } from './minute.entity';

@Entity('meetings')
export class MeetingEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @ManyToOne(() => CommitteeEntity, { nullable: false })
  committee: CommitteeEntity;

  @Column({ type: 'datetime', name: 'scheduled_at', nullable: true })
  scheduledAt: Date | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location?: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'zoom_link' })
  zoomLink?: string;

  /** 안건 제출 마감 (미정 시 null — 마감 검증 생략) */
  @Column({ type: 'datetime', name: 'agenda_deadline', nullable: true })
  agendaDeadline: Date | null;

  @Column({
    type: 'enum',
    enum: MeetingStatus,
    default: MeetingStatus.DRAFT,
  })
  status: MeetingStatus;

  @ManyToOne(() => UserEntity, { nullable: false })
  createdBy: UserEntity;

  @Column({ type: 'text', nullable: true })
  description?: string;

  // Relations
  @OneToMany(() => MeetingParticipantEntity, (p) => p.meeting, {
    cascade: true,
  })
  participants?: MeetingParticipantEntity[];

  @OneToMany(() => AgendaItemEntity, (agenda) => agenda.meeting)
  agendas?: AgendaItemEntity[];

  @OneToOne(() => MinuteEntity, (m) => m.meeting)
  minutes?: MinuteEntity;
}
