import { ApiProperty } from '@nestjs/swagger';
import { GuidelineEntity } from '../../database/entities/guideline.entity';

export class GuidelineResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  title: string;

  @ApiProperty()
  content: string;

  @ApiProperty({ required: false })
  filePath?: string;

  @ApiProperty({ required: false })
  fileName?: string;

  @ApiProperty({ required: false })
  updatedBy?: {
    id: number;
    name: string;
  };

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(entity: GuidelineEntity) {
    this.id = entity.id;
    this.title = entity.title;
    this.content = entity.contentMd;
    this.filePath = entity.filePath;
    this.fileName = entity.fileName;
    this.updatedBy = entity.updatedBy
      ? { id: entity.updatedBy.id, name: entity.updatedBy.name }
      : undefined;
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;
  }
}
