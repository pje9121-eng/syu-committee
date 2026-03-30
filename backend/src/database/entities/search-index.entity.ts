import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MinuteEntity } from './minute.entity';
import { AgendaItemEntity } from './agenda-item.entity';

@Entity('search_index')
@Index(['minute'])
export class SearchIndexEntity extends BaseEntity {
  @ManyToOne(() => MinuteEntity, (minute) => minute.searchIndices, {
    onDelete: 'CASCADE',
  })
  minute: MinuteEntity;

  @ManyToOne(() => AgendaItemEntity, (agenda) => agenda.searchIndices, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  agendaItem?: AgendaItemEntity;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'longtext', name: 'content_tsv' })
  contentTsv: string;
}




