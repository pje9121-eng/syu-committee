import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission } from '../../common/enums/permission.enum';
import { normalizeUserRole } from '../../common/enums/user-role.enum';
import { hasAnyPermission } from '../../common/constants/role-permissions.constant';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

/**
 * Permission 기반 접근 제어 가드
 * @Permissions() 데코레이터와 함께 사용
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // 권한 지정이 없으면 통과
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // 인증되지 않은 사용자
    if (!user) {
      throw new ForbiddenException('인증이 필요합니다.');
    }

    // 사용자 역할에 필요한 권한 중 하나라도 있는지 확인 (OR 조건)
    const normalizedRole = normalizeUserRole(user.role);
    if (!normalizedRole) {
      throw new ForbiddenException('이 작업을 수행할 권한이 없습니다.');
    }

    const hasPermission = hasAnyPermission(normalizedRole, requiredPermissions);

    if (!hasPermission) {
      throw new ForbiddenException('이 작업을 수행할 권한이 없습니다.');
    }

    return true;
  }
}
