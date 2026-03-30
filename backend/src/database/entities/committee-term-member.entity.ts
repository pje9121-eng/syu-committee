import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { CommitteeTermEntity } from './committee-term.entity';
import { UserEntity } from './user.entity';
import { CommitteeMemberRole } from './committee-member.entity';

@Entity('committee_term_members')
@Unique(['committeeTerm', 'user'])
export class CommitteeTermMemberEntity extends BaseEntity {
  @ManyToOne(() => CommitteeTermEntity, (term) => term.members, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  committeeTerm: CommitteeTermEntity;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: CommitteeMemberRole,
    default: CommitteeMemberRole.MEMBER,
  })
  role: CommitteeMemberRole;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'varchar', length: 64, name: 'sso_identifier', nullable: true })
  ssoIdentifier?: string;
}
