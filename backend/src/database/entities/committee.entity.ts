import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MinuteEntity } from './minute.entity';
import { CommitteeTermEntity } from './committee-term.entity';
import { MeetingEntity } from './meeting.entity';

@Entity('committees')
export class CommitteeEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'tinyint', name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => MinuteEntity, (minute) => minute.committee)
  minutes?: MinuteEntity[];

  @OneToMany(() => MeetingEntity, (meeting) => meeting.committee)
  meetings?: MeetingEntity[];

  @OneToMany(() => CommitteeTermEntity, (term) => term.committee)
  terms?: CommitteeTermEntity[];
}




