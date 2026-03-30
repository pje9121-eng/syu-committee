import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { CommitteeEntity } from './committee.entity';
import { UserEntity } from './user.entity';

export enum CommitteeMemberRole {
  CHAIR = 'chair',         // 위원장
  SECRETARY = 'secretary', // 간사
  MEMBER = 'member',       // 위원
}

@Entity('committee_members')
@Unique(['committee', 'user', 'semester'])
export class CommitteeMemberEntity extends BaseEntity {
  @ManyToOne(() => CommitteeEntity, { onDelete: 'CASCADE', nullable: false })
  committee: CommitteeEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: CommitteeMemberRole,
    default: CommitteeMemberRole.MEMBER,
  })
  role: CommitteeMemberRole;

  @Column({ type: 'varchar', length: 20, nullable: true })
  semester?: string; // e.g. "2026-1"

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}
