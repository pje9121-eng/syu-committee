import { ApiProperty } from '@nestjs/swagger';
import { DepartmentEntity } from '../../database/entities/department.entity';

export class DepartmentResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false, nullable: true })
  emailAlias?: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(entity: DepartmentEntity) {
    this.id = entity.id;
    this.name = entity.name;
    this.emailAlias = entity.emailAlias ?? null;
    this.isActive = entity.isActive;
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;
  }
}




