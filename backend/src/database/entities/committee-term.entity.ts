import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { CommitteeEntity } from './committee.entity';
import { CommitteeTermMemberEntity } from './committee-term-member.entity';

@Entity('committee_terms')
export class CommitteeTermEntity extends BaseEntity {
  @ManyToOne(() => CommitteeEntity, (committee) => committee.terms, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  committee: CommitteeEntity;

  @OneToMany(() => CommitteeTermMemberEntity, (member) => member.committeeTerm)
  members: CommitteeTermMemberEntity[];

  @Column({ type: 'varchar', length: 20, name: 'term_key' })
  termKey: string;

  @Column({ type: 'date', name: 'start_date', nullable: true })
  startDate?: Date;

  @Column({ type: 'date', name: 'end_date', nullable: true })
  endDate?: Date;

  @Column({ type: 'boolean', name: 'is_active', default: false })
  isActive: boolean;

}
