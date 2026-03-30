import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MeetingEntity } from './meeting.entity';
import { UserEntity } from './user.entity';

@Entity('meeting_chat_messages')
export class MeetingChatMessageEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, { onDelete: 'CASCADE', nullable: false })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  user: UserEntity;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'boolean', name: 'is_deleted', default: false })
  isDeleted: boolean;

  @Column({ type: 'datetime', name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
