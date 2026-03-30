import { SetMetadata } from '@nestjs/common';
import { Permission } from '../../common/enums/permission.enum';

export const PERMISSIONS_KEY = 'permissions';

/**
 * 필요한 권한을 지정하는 데코레이터
 * @param permissions 필요한 권한 목록
 */
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
