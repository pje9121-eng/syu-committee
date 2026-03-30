import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../common/enums';

export class LoginResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  expiresIn: string;

  @ApiProperty()
  user: {
    id: number;
    email: string;
    name: string;
    role: UserRole;
    departmentId?: number | null;
  };
}




