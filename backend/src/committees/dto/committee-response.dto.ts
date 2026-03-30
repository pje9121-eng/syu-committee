import { ApiProperty } from '@nestjs/swagger';
import { CommitteeEntity } from '../../database/entities/committee.entity';

export class CommitteeResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false, nullable: true })
  description?: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(entity: CommitteeEntity) {
    this.id = entity.id;
    this.name = entity.name;
    this.description = entity.description ?? null;
    // DB tinyint(0/1) 등이 그대로 오는 환경에서도 JSON에 true/false로 내려가도록 정규화
    this.isActive = Boolean(entity.isActive);
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;
  }
}




