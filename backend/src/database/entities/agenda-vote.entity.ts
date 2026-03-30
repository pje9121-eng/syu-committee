import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { VoteChoice } from '../../common/enums';
import { AgendaItemEntity } from './agenda-item.entity';
import { MeetingEntity } from './meeting.entity';
import { UserEntity } from './user.entity';

@Entity('agenda_votes')
@Unique(['agenda', 'user']) // 안건별 사용자당 1표
export class AgendaVoteEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, { onDelete: 'CASCADE', nullable: false })
  meeting: MeetingEntity;

  @ManyToOne(() => AgendaItemEntity, { onDelete: 'CASCADE', nullable: false })
  agenda: AgendaItemEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: VoteChoice,
  })
  choice: VoteChoice;

  @Column({ type: 'datetime', name: 'voted_at' })
  votedAt: Date;
}
