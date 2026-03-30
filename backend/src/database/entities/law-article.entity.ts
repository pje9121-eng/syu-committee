import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { UserEntity } from './user.entity';

@Entity('law_articles')
export class LawArticleEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'longtext', name: 'content_md' })
  contentMd: string;

  @Column({ type: 'simple-json', nullable: true })
  tags?: string[];

  @ManyToOne(() => UserEntity, (user) => user.updatedLaws, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  updatedBy?: UserEntity;
}




