import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TypoCheckStatus, TypoProvider } from '../../common/enums';
import { MinuteEntity } from './minute.entity';

@Entity('typo_checks')
@Index(['status'])
export class TypoCheckEntity extends BaseEntity {
  @ManyToOne(() => MinuteEntity, (minute) => minute.typoChecks, {
    onDelete: 'CASCADE',
  })
  minute: MinuteEntity;

  @Column({
    type: 'enum',
    enum: TypoProvider,
    default: TypoProvider.LANGUAGETOOL,
  })
  provider: TypoProvider;

  @Column({
    type: 'enum',
    enum: TypoCheckStatus,
    default: TypoCheckStatus.QUEUED,
  })
  status: TypoCheckStatus;

  @Column({ type: 'longtext', name: 'result_json', nullable: true })
  resultJson?: string;
}




