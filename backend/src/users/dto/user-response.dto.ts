import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../common/enums';
import { UserEntity } from '../../database/entities/user.entity';

class DepartmentSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;
}

export class UserResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: UserRole })
  role: UserRole;

  @ApiProperty({ type: DepartmentSummaryDto, nullable: true })
  department?: DepartmentSummaryDto | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(entity: UserEntity) {
    this.id = entity.id;
    this.email = entity.email;
    this.name = entity.name;
    this.role = entity.role;
    this.createdAt = entity.createdAt;
    this.updatedAt = entity.updatedAt;

    if (entity.department) {
      this.department = {
        id: entity.department.id,
        name: entity.department.name,
      };
    } else {
      this.department = null;
    }
  }
}



