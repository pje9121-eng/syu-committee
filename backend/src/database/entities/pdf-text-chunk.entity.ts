import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MinuteEntity } from './minute.entity';

@Entity('pdf_text_chunks')
@Index(['minute', 'chunkIndex'])
export class PdfTextChunkEntity extends BaseEntity {
  @ManyToOne(() => MinuteEntity, (minute) => minute.pdfChunks, {
    onDelete: 'CASCADE',
  })
  minute: MinuteEntity;

  @Column({ type: 'int', name: 'chunk_index' })
  chunkIndex: number;

  @Column({ type: 'longtext' })
  text: string;

  @Column({ type: 'int', nullable: true })
  tokens?: number;

  @Column({ type: 'longtext', nullable: true })
  embedding?: string;
}




