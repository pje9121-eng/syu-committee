import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { UserEntity } from './user.entity';

@Entity('guidelines')
export class GuidelineEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'longtext', name: 'content_md' })
  contentMd: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'file_path' })
  filePath?: string;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'file_name' })
  fileName?: string;

  @ManyToOne(() => UserEntity, (user) => user.updatedGuidelines, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  updatedBy?: UserEntity;
}
