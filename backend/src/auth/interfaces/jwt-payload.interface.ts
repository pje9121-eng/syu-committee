import { UserRole } from '../../common/enums';

export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
  departmentId?: number | null;
}




